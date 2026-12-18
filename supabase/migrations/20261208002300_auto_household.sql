-- No more "Set up your household" screen: everyone gets a household automatically the first time
-- they open the app (or joins the family whose invite link they signed up from), and a household
-- can be renamed. Also gives a household to existing confirmed accounts that never made one.

-- 1. Join (with an invite code) or create the caller's household, if they don't have one yet.
--    Returns {"id": ..., "created": true|false, "joined": true|false}. Safe to call more than once:
--    a lock per person stops two quick requests from making two households.
create or replace function public.ensure_household(invite text default null, default_name text default 'Our kitchen')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform pg_advisory_xact_lock(hashtext('ensure_household:' || auth.uid()::text));
  hid := public.current_household_id();
  if hid is not null then
    return jsonb_build_object('id', hid, 'created', false, 'joined', false);
  end if;
  if invite is not null then
    select id into hid from public.households where invite_code = lower(btrim(invite));
    if hid is not null then
      insert into public.household_members (household_id, user_id) values (hid, auth.uid());
      return jsonb_build_object('id', hid, 'created', false, 'joined', true);
    end if;
  end if;
  insert into public.households (name)
  values (coalesce(nullif(left(btrim(default_name), 60), ''), 'Our kitchen'))
  returning id into hid;
  insert into public.household_members (household_id, user_id) values (hid, auth.uid());
  return jsonb_build_object('id', hid, 'created', true, 'joined', false);
end;
$$;
revoke all on function public.ensure_household(text, text) from public, anon;
grant execute on function public.ensure_household(text, text) to authenticated;

-- 2. Rename your household (any member can).
create or replace function public.rename_household(new_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text := left(btrim(coalesce(new_name, '')), 60);
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if clean = '' then raise exception 'empty name'; end if;
  update public.households set name = clean where id = public.current_household_id();
  if not found then raise exception 'no household'; end if;
  return clean;
end;
$$;
revoke all on function public.rename_household(text) from public, anon;
grant execute on function public.rename_household(text) to authenticated;

-- 3. Existing accounts with a confirmed email and no household get one now, dated to when they
--    signed up and with how they found the app. (Unconfirmed accounts get theirs automatically
--    when they confirm and open the app.)
do $$
declare
  u record;
  hid uuid;
begin
  for u in
    select id, created_at, raw_user_meta_data -> 'signup_source' as src
      from auth.users
     where email_confirmed_at is not null
       and not exists (select 1 from public.household_members m where m.user_id = auth.users.id)
  loop
    insert into public.households (name, created_at, signup_source)
    values ('Our kitchen', u.created_at,
            case when jsonb_typeof(u.src) = 'object' then u.src end)
    returning id into hid;
    insert into public.household_members (household_id, user_id, created_at) values (hid, u.id, u.created_at);
  end loop;
end $$;

-- 4. The dashboard's "Free plan full / nearly full" counts now include bonus recipe spots.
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
    'free_full', (select count(*) from hh where plan = 'free' and recipes >= 10 + bonus_recipes),
    'free_near', (select count(*) from hh where plan = 'free' and recipes between 8 + bonus_recipes and 9 + bonus_recipes),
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
