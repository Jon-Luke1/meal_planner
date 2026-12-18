-- Free plan: no more 14-day trials. Every household can use the app for free with up to 10 saved
-- recipes. Unlimited recipes come with a subscription, founding households, or a gift
-- (households.trial_ends_at now means "unlimited until", set only by gifts).

-- 1. New households no longer start a trial.
alter table public.households alter column trial_ends_at drop default;

-- 2. End the regular 14-day trials now (households move to the Free plan and keep every recipe).
--    Longer ones (3-month gifts, or early households moved to 3 months by hand) are kept.
update public.households
   set trial_ends_at = null
 where trial_ends_at is not null
   and trial_ends_at <= created_at + interval '15 days';

-- 3. Who gets unlimited recipes. Keep in step with accessFor() in src/lib/billing.ts.
create or replace function public.household_is_unlimited(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select h.is_founder
         or h.subscription_status in ('active', 'trialing', 'past_due')
         or h.trial_ends_at > now()
       from public.households h
      where h.id = hid),
    false);
$$;
revoke all on function public.household_is_unlimited(uuid) from public, anon;
grant execute on function public.household_is_unlimited(uuid) to authenticated;

-- 4. Enforce the limit for every way a recipe is added (typed, imported, pasted, saved from a
--    share link). The app shows a friendly message when it sees 'recipe_limit'.
--    Keep 10 in step with FREE_RECIPE_LIMIT in src/lib/billing.ts.
create or replace function public.enforce_recipe_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.household_is_unlimited(new.household_id)
     and (select count(*) from public.recipes where household_id = new.household_id) >= 10 then
    raise exception 'recipe_limit' using hint = 'The Free plan holds up to 10 recipes.';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_recipe_limit on public.recipes;
create trigger enforce_recipe_limit
  before insert on public.recipes
  for each row execute function public.enforce_recipe_limit();

-- 5. A 3-month gift now gives 3 months of unlimited recipes, including to households on the Free
--    plan (before, a household with no trial date was "early access" and didn't need one).
create or replace function public.redeem_trial_gift(gift_code text)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  hid uuid := public.current_household_id();
  g public.trial_gifts;
  h public.households;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if hid is null then raise exception 'no household'; end if;

  select * into g from public.trial_gifts where code = lower(trim(gift_code)) for update;
  if not found then return 'invalid'; end if;
  -- Old 14-day links: the app is free now, so there's nothing to add.
  if g.days <> 90 then return 'not_needed'; end if;
  if g.redeemed_at is not null then
    return case when g.redeemed_household = hid then 'applied' else 'used' end;
  end if;
  if g.household_id = hid then return 'own_gift'; end if;

  select * into h from public.households where id = hid;
  if h.is_founder then return 'not_needed'; end if;
  if h.subscription_status in ('active', 'trialing', 'past_due') then return 'subscribed'; end if;

  update public.households
     set trial_ends_at = greatest(coalesce(trial_ends_at, now()), now() + interval '90 days')
   where id = hid;
  update public.trial_gifts set redeemed_household = hid, redeemed_at = now() where code = g.code;
  return 'applied';
end;
$$;
revoke all on function public.redeem_trial_gift(text) from public, anon;
grant execute on function public.redeem_trial_gift(text) to authenticated;
