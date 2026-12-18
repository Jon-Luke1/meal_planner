-- "Give a friend, get recipes": when someone signs up from your Share with a friend link or from a
-- recipe you shared, both households get 5 more free recipe spots (the sharer up to 5 friends, +25).
-- Bonus spots only matter on the Free plan; Unlimited households keep them in case they go back.

alter table public.households
  add column if not exists share_code text unique
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  add column if not exists referred_by uuid references public.households(id) on delete set null,
  add column if not exists bonus_recipes integer not null default 0;
-- Existing households get their own code from the default above; make sure none is missing.
update public.households set share_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
 where share_code is null;
create index if not exists households_referred_by on public.households (referred_by);

-- Recount a household's bonus: 5 for being invited, plus 5 for each friend it invited (up to 5).
-- Keep 5 / 5 in step with REFERRAL_BONUS / REFERRAL_MAX in src/lib/billing.ts.
create or replace function public.refresh_bonus_recipes(hid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.households h
     set bonus_recipes = 5 * (h.referred_by is not null)::int
                       + 5 * least(5, (select count(*) from public.households f where f.referred_by = h.id))::int
   where h.id = hid;
$$;
revoke all on function public.refresh_bonus_recipes(uuid) from public, anon, authenticated;

-- The recipe limit is now 10 plus the household's bonus.
create or replace function public.enforce_recipe_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cap integer := 10 + coalesce((select bonus_recipes from public.households where id = new.household_id), 0);
begin
  if not public.household_is_unlimited(new.household_id)
     and (select count(*) from public.recipes where household_id = new.household_id) >= cap then
    raise exception 'recipe_limit' using hint = format('The Free plan holds up to %s recipes.', cap);
  end if;
  return new;
end;
$$;

-- set_signup_source() also credits whoever brought a brand-new household here: the household whose
-- share code is in the link (?ref=), or the one whose shared recipe they landed on first (/r/...).
create or replace function public.set_signup_source(src jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean jsonb;
  me uuid := public.current_household_id();
  sharer uuid;
  landing_token text;
begin
  if src is null or jsonb_typeof(src) <> 'object' then
    return;
  end if;
  select jsonb_object_agg(key, left(value #>> '{}', 100))
    into clean
    from jsonb_each(src)
   where key in ('source', 'medium', 'campaign', 'term', 'content', 'gclid', 'ref', 'by', 'landing', 'at')
     and jsonb_typeof(value) in ('string', 'boolean', 'number');
  if clean is null then
    return;
  end if;
  update public.households
     set signup_source = clean
   where id = me
     and signup_source is null
     and created_at > now() - interval '1 day';
  if not found then
    return; -- not new, or already recorded: no second reward
  end if;

  if clean ? 'by' then
    select id into sharer from public.households where share_code = clean->>'by';
  end if;
  if sharer is null then
    landing_token := substring(clean->>'landing' from '^/r/([0-9a-fA-F-]{36})');
    if landing_token is not null then
      select household_id into sharer from public.recipe_shares where token = landing_token::uuid;
    end if;
  end if;
  if sharer is null or sharer = me then
    return;
  end if;
  update public.households set referred_by = sharer where id = me and referred_by is null;
  perform public.refresh_bonus_recipes(me);
  perform public.refresh_bonus_recipes(sharer);
end;
$$;
revoke all on function public.set_signup_source(jsonb) from public, anon;
grant execute on function public.set_signup_source(jsonb) to authenticated;
