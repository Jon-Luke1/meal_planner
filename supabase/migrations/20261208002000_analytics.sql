-- Owner analytics (/analytics). Three small pieces of usage data, plus one summary function.
-- Nothing here is readable from the app's public API: only the server's service role can use it.
-- Days are counted in US Eastern time.

create or replace function public.analytics_day(ts timestamptz default now())
returns date
language sql
stable
as $$ select (ts at time zone 'America/New_York')::date $$;

-- 1. Visits to the public pages (welcome, sign-in, gift, shared recipe, invite, legal), counted per
--    day, page and source. No cookies, IP addresses or anything about the visitor is stored.
create table if not exists public.page_visits (
  day date not null,
  path text not null,
  source text not null,
  visits int not null default 0,
  primary key (day, path, source)
);
alter table public.page_visits enable row level security;
revoke all on public.page_visits from anon, authenticated;
grant select, insert, update on public.page_visits to service_role;

create or replace function public.log_page_visit(p_path text, p_source text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.page_visits (day, path, source, visits)
  values (public.analytics_day(), left(p_path, 60), left(coalesce(nullif(p_source, ''), 'direct'), 60), 1)
  on conflict (day, path, source) do update set visits = public.page_visits.visits + 1;
$$;
revoke all on function public.log_page_visit(text, text) from public, anon, authenticated;
grant execute on function public.log_page_visit(text, text) to service_role;

-- 2. When each signed-in account last used the app, and which days it did (for daily active users).
--    Written at most about once an hour per person.
create table if not exists public.user_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
create table if not exists public.user_active_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table public.user_activity enable row level security;
alter table public.user_active_days enable row level security;
revoke all on public.user_activity, public.user_active_days from anon, authenticated;
grant select on public.user_activity, public.user_active_days to service_role;

create or replace function public.mark_user_active()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.user_activity (user_id, last_seen_at) values (auth.uid(), now())
  on conflict (user_id) do update set last_seen_at = now();
  insert into public.user_active_days (user_id, day) values (auth.uid(), public.analytics_day())
  on conflict do nothing;
end;
$$;
revoke all on function public.mark_user_active() from public, anon;
grant execute on function public.mark_user_active() to authenticated;

-- 3. Everything the dashboard shows, in one call. Plan rules match accessFor() in src/lib/billing.ts.
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  today date := public.analytics_day();
  result jsonb;
begin
  with
  seen as (
    select u.id, u.email, u.created_at,
           greatest(a.last_seen_at, u.last_sign_in_at) as last_seen
    from auth.users u
    left join public.user_activity a on a.user_id = u.id
  ),
  hh as (
    select h.*,
           case
             when h.is_founder then 'founder'
             when h.subscription_status in ('active', 'trialing', 'past_due') then
               case when h.subscription_status = 'past_due' then 'past_due'
                    when h.subscription_plan = 'yearly' then 'yearly' else 'monthly' end
             when h.trial_ends_at > now() then 'gift'
             else 'free'
           end as plan,
           (select count(*) from public.recipes r where r.household_id = h.id) as recipes,
           (select count(*) from public.household_members m where m.household_id = h.id) as members,
           (select max(s.last_seen) from public.household_members m join seen s on s.id = m.user_id
             where m.household_id = h.id) as last_seen
    from public.households h
  ),
  days as (select (today - g)::date as day from generate_series(0, 29) g)
  select jsonb_build_object(
    'generated_at', now(),
    'totals', jsonb_build_object(
      'users', (select count(*) from auth.users),
      'users_confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
      'households', (select count(*) from public.households),
      'recipes', (select count(*) from public.recipes),
      'visits_30d', (select coalesce(sum(visits), 0) from public.page_visits where day > today - 30),
      'signups_30d', (select count(*) from auth.users where public.analytics_day(created_at) > today - 30)
    ),
    'active_users', jsonb_build_object(
      'd1', (select count(*) from seen where last_seen > now() - interval '24 hours'),
      'd7', (select count(*) from seen where last_seen > now() - interval '7 days'),
      'd30', (select count(*) from seen where last_seen > now() - interval '30 days')
    ),
    'active_households', jsonb_build_object(
      'd1', (select count(*) from hh where last_seen > now() - interval '24 hours'),
      'd7', (select count(*) from hh where last_seen > now() - interval '7 days'),
      'd30', (select count(*) from hh where last_seen > now() - interval '30 days')
    ),
    'daily', (
      select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'visits', (select coalesce(sum(v.visits), 0) from public.page_visits v where v.day = d.day),
        'signups', (select count(*) from auth.users u where public.analytics_day(u.created_at) = d.day),
        'households', (select count(*) from public.households h where public.analytics_day(h.created_at) = d.day),
        'active_users', (select count(*) from public.user_active_days a where a.day = d.day),
        'recipes', (select count(*) from public.recipes r where public.analytics_day(r.created_at) = d.day),
        'grocery_items', (select count(*) from public.grocery_items g where public.analytics_day(g.created_at) = d.day)
      ) order by d.day)
      from days d
    ),
    -- Households created in the last 30 days: how many are still active and how many pay.
    'funnel', (
      select jsonb_build_object(
        'households', count(*),
        'active_7d', count(*) filter (where last_seen > now() - interval '7 days'),
        'with_recipe', count(*) filter (where recipes > 0),
        'paying', count(*) filter (where plan in ('monthly', 'yearly', 'past_due')))
      from hh where public.analytics_day(created_at) > today - 30
    ),
    'plans', (select jsonb_object_agg(plan, n) from (select plan, count(*) as n from hh group by plan) p),
    'canceling', (select count(*) from hh where plan in ('monthly', 'yearly') and cancel_at_period_end),
    'free_full', (select count(*) from hh where plan = 'free' and recipes >= 10),
    'free_near', (select count(*) from hh where plan = 'free' and recipes between 8 and 9),
    'sources', (
      select coalesce(jsonb_agg(s order by s.households desc), '[]'::jsonb) from (
        select coalesce(lower(signup_source ->> 'source'), signup_source ->> 'ref', 'direct / unknown') as source,
               count(*) as households,
               count(*) filter (where last_seen > now() - interval '7 days') as active_7d,
               count(*) filter (where plan in ('monthly', 'yearly', 'past_due')) as paying
        from hh group by 1
      ) s
    ),
    'visit_sources', (
      select coalesce(jsonb_agg(v order by v.visits desc), '[]'::jsonb) from (
        select source, sum(visits) as visits from public.page_visits where day > today - 30 group by source
      ) v
    ),
    'pages', (
      select coalesce(jsonb_agg(p order by p.visits desc), '[]'::jsonb) from (
        select path, sum(visits) as visits from public.page_visits where day > today - 30 group by path
      ) p
    ),
    'engagement', jsonb_build_object(
      'with_recipe', (select count(*) from hh where recipes > 0),
      'with_plan', (select count(distinct household_id) from public.meal_plan_entries),
      'with_groceries', (select count(*) from (select household_id from public.grocery_items
                                                  union select household_id from public.grocery_history) g),
      'imported_recipes', (select count(*) from public.recipes where source_url is not null),
      'share_links', (select count(*) from public.recipe_shares),
      'kroger_connected', (select count(*) from public.kroger_accounts where refresh_token is not null),
      'multi_member', (select count(*) from hh where members > 1),
      'avg_recipes', (select round(avg(recipes), 1) from hh where recipes > 0)
    ),
    -- Of people who signed up 8 to 37 days ago, how many used the app in the last 7 days.
    'retention', (
      select jsonb_build_object(
        'cohort', count(*),
        'returned', count(*) filter (where last_seen > now() - interval '7 days'))
      from seen
      where created_at between now() - interval '37 days' and now() - interval '8 days'
    ),
    'recent', (
      select coalesce(jsonb_agg(r order by r.created_at desc), '[]'::jsonb) from (
        select s.created_at, s.email, s.last_seen, h.name as household, h.plan, h.recipes,
               coalesce(lower(h.signup_source ->> 'source'), h.signup_source ->> 'ref') as source
        from seen s
        left join public.household_members m on m.user_id = s.id
        left join hh h on h.id = m.household_id
        order by s.created_at desc
        limit 15
      ) r
    )
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_stats() from public, anon, authenticated;
grant execute on function public.admin_stats() to service_role;
