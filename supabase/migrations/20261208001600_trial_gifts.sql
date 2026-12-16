-- "Send a friend a free trial" links (/gift/<code>).
-- Everyone can send a 14-day link: it's the normal trial, with a friendly page naming who sent it,
-- and one link per household is reused. Founders can also send 3-month (90-day) links; each of
-- those works once, and applies to the friend's own household (new or existing).

create table public.trial_gifts (
  code text primary key default encode(gen_random_bytes(6), 'hex'),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  days int not null check (days in (14, 90)),
  redeemed_household uuid references public.households(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Only reachable through the functions below.
alter table public.trial_gifts enable row level security;
revoke all on public.trial_gifts from anon, authenticated;

-- Returns a link code for the caller's household. 14-day links are reused; 90-day links are new
-- each time and only founders can make them.
create function public.create_trial_gift(gift_days int)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  hid uuid := public.current_household_id();
  result text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if hid is null then raise exception 'no household'; end if;
  if gift_days = 14 then
    select code into result from public.trial_gifts
    where household_id = hid and days = 14 order by created_at limit 1;
    if found then return result; end if;
  elsif gift_days = 90 then
    if not exists (select 1 from public.households where id = hid and is_founder) then
      raise exception 'only founders can send 3-month trials';
    end if;
  else
    raise exception 'invalid trial length';
  end if;
  insert into public.trial_gifts (household_id, days) values (hid, gift_days) returning code into result;
  return result;
end;
$$;
revoke all on function public.create_trial_gift(int) from public, anon;
grant execute on function public.create_trial_gift(int) to authenticated;

-- What a gift link offers, for its landing page (works signed out). Null if unknown or used up.
create function public.get_trial_gift(gift_code text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('days', g.days, 'from', h.name)
  from public.trial_gifts g
  join public.households h on h.id = g.household_id
  where g.code = lower(trim(gift_code))
    and (g.days = 14 or g.redeemed_at is null);
$$;
revoke all on function public.get_trial_gift(text) from public;
grant execute on function public.get_trial_gift(text) to anon, authenticated;

-- Applies a 3-month gift to the caller's household: its trial then runs to 90 days from now.
-- Returns 'applied', or why not: 'not_needed' (14-day links: new households already get 14 days;
-- founders and early households don't pay), 'subscribed', 'own_gift', 'used' or 'invalid'.
create function public.redeem_trial_gift(gift_code text)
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
  if g.days <> 90 then return 'not_needed'; end if;
  if g.redeemed_at is not null then
    return case when g.redeemed_household = hid then 'applied' else 'used' end;
  end if;
  if g.household_id = hid then return 'own_gift'; end if;

  select * into h from public.households where id = hid;
  if h.is_founder or h.trial_ends_at is null then return 'not_needed'; end if;
  if h.subscription_status in ('active', 'trialing', 'past_due') then return 'subscribed'; end if;

  update public.households
  set trial_ends_at = greatest(trial_ends_at, now() + interval '90 days')
  where id = hid;
  update public.trial_gifts set redeemed_household = hid, redeemed_at = now() where code = g.code;
  return 'applied';
end;
$$;
revoke all on function public.redeem_trial_gift(text) from public, anon;
grant execute on function public.redeem_trial_gift(text) to authenticated;
