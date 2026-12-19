-- 1. Ratings: each household can rate its own saved recipes 1–5 stars.
-- 2. "Popular this week" on Discover: recipes saved from public websites, ranked across all
--    households by saves and ratings. Only website recipes are included, never who saved them.
-- 3. Recipe import log, so the owner can see which websites the importer struggles with.

-- ───────── 1. Ratings ─────────
alter table public.recipes add column if not exists rating smallint check (rating between 1 and 5);

-- ───────── 2. Popular this week ─────────
-- One key per web page: host and path, without "www.", the query string or a trailing slash.
create or replace function public.recipe_url_key(u text)
returns text
language sql
immutable
as $$
  select nullif(rtrim(regexp_replace(lower(split_part(split_part(btrim(u), '#', 1), '?', 1)), '^https?://(www\.)?', ''), '/'), '')
   where u ~* '^https?://[^/]+';
$$;

-- Website recipes, with how many households saved each, and the best copy of it (the one with the
-- most ingredients matched to nutrition, then the newest) to show and to copy from.
create or replace view public.popular_recipe_source
with (security_barrier = true) as
with r as (
  select x.*, public.recipe_url_key(x.source_url) as key,
         (select count(*) from public.recipe_ingredients i where i.recipe_id = x.id and i.nutrition_status = 'matched') as matched
    from public.recipes x
   where public.recipe_url_key(x.source_url) is not null
),
agg as (
  select key,
         count(distinct household_id) as saves,
         count(distinct household_id) filter (where created_at > now() - interval '7 days') as saves_7d,
         avg(rating)::numeric(3, 2) as avg_rating,
         count(rating) as ratings
    from r group by key
),
rep as (
  select distinct on (key) * from r order by key, matched desc, created_at desc
)
select rep.key, rep.id as recipe_id, rep.title, rep.source_url, rep.servings, rep.prep_minutes, rep.cook_minutes,
       case when rep.image_url ~* '^https?://' and rep.image_url !~ '/storage/v1/' then rep.image_url end as image_url,
       agg.saves, agg.saves_7d, agg.avg_rating, agg.ratings,
       -- Each household that saved it this week: 2 points; each household ever: 1; ratings move it
       -- up (5 stars) or down (1 star), more so the more ratings it has (up to 5).
       (2 * agg.saves_7d + agg.saves + coalesce((agg.avg_rating - 3) * least(agg.ratings, 5) / 2.0, 0))::numeric(8, 2) as score
  from rep join agg using (key);
revoke all on public.popular_recipe_source from public, anon, authenticated;

create or replace function public.popular_recipes(max_rows int default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(row_to_json(p) order by p.score desc, p.saves desc, p.title), '[]'::jsonb)
  from (
    select s.key, s.title, s.source_url, s.image_url, s.saves, s.saves_7d, s.avg_rating, s.ratings, s.score,
           coalesce(s.prep_minutes, 0) + coalesce(s.cook_minutes, 0) as minutes,
           n.kcal, n.protein, n.carbs, n.fat,
           exists (select 1 from public.recipes m
                    where m.household_id = public.current_household_id()
                      and public.recipe_url_key(m.source_url) = s.key) as mine
      from public.popular_recipe_source s
      left join lateral (
        select round(sum(i.grams * i.kcal_100g / 100) / greatest(s.servings, 1)) as kcal,
               round(sum(i.grams * i.protein_100g / 100) / greatest(s.servings, 1)) as protein,
               round(sum(i.grams * i.carbs_100g / 100) / greatest(s.servings, 1)) as carbs,
               round(sum(i.grams * i.fat_100g / 100) / greatest(s.servings, 1)) as fat
          from public.recipe_ingredients i
         where i.recipe_id = s.recipe_id and i.nutrition_status = 'matched' and i.grams is not null
        having count(*) > 0
      ) n on true
     order by s.score desc, s.saves desc, s.title
     limit greatest(1, least(coalesce(max_rows, 30), 60))
  ) p;
$$;
revoke all on function public.popular_recipes(int) from public, anon;
grant execute on function public.popular_recipes(int) to authenticated;

-- "Add to my recipes": copies the best copy of a popular website recipe (with its ingredients and
-- nutrition) into the caller's household. Returns {"id": ..., "existing": true} if it's already saved.
-- The Free plan's recipe limit still applies (the insert raises 'recipe_limit').
create or replace function public.add_popular_recipe(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid := public.current_household_id();
  src record;
  have uuid;
  new_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if hid is null then raise exception 'no household'; end if;
  select id into have from public.recipes
   where household_id = hid and public.recipe_url_key(source_url) = p_key
   order by created_at limit 1;
  if have is not null then
    return jsonb_build_object('id', have, 'existing', true);
  end if;
  select r.* into src from public.recipes r
    join public.popular_recipe_source s on s.recipe_id = r.id
   where s.key = p_key;
  if src.id is null then raise exception 'not found'; end if;

  insert into public.recipes (household_id, title, description, servings, prep_minutes, cook_minutes,
                              instructions, source_url, image_url, created_by)
  values (hid, src.title, src.description, src.servings, src.prep_minutes, src.cook_minutes,
          src.instructions, src.source_url,
          case when src.image_url ~* '^https?://' and src.image_url !~ '/storage/v1/' then src.image_url end,
          auth.uid())
  returning id into new_id;
  insert into public.recipe_ingredients (recipe_id, household_id, name, quantity, unit, position,
    fdc_id, food_name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status, nutrition_updated_at)
  select new_id, hid, name, quantity, unit, position,
         fdc_id, food_name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status, nutrition_updated_at
    from public.recipe_ingredients where recipe_id = src.id;
  return jsonb_build_object('id', new_id, 'existing', false);
end;
$$;
revoke all on function public.add_popular_recipe(text) from public, anon;
grant execute on function public.add_popular_recipe(text) to authenticated;

-- ───────── 3. Recipe import log ─────────
-- One row per "Import Recipe Link" attempt: the website, the page, and how it went. Nothing about
-- who imported it. Written and read only by the server (service role).
create table if not exists public.recipe_imports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  host text not null,
  url text,
  status text not null check (status in ('ok', 'partial', 'no_recipe', 'blocked', 'error')),
  missing text[] not null default '{}',
  error text
);
create index if not exists recipe_imports_created_at on public.recipe_imports (created_at desc);
alter table public.recipe_imports enable row level security;
revoke all on public.recipe_imports from anon, authenticated;
grant select, insert, delete on public.recipe_imports to service_role;

-- Owner dashboard: the last 30 days by website (worst first), and the latest problems.
create or replace function public.import_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'totals', (select jsonb_build_object(
                 'attempts', count(*),
                 'ok', count(*) filter (where status = 'ok'),
                 'partial', count(*) filter (where status = 'partial'),
                 'failed', count(*) filter (where status in ('no_recipe', 'blocked', 'error')))
               from public.recipe_imports where created_at > now() - interval '30 days'),
    'sites', (select coalesce(jsonb_agg(s order by s.failed + s.partial desc, s.attempts desc), '[]'::jsonb) from (
                select host, count(*) as attempts,
                       count(*) filter (where status = 'ok') as ok,
                       count(*) filter (where status = 'partial') as partial,
                       count(*) filter (where status in ('no_recipe', 'blocked', 'error')) as failed,
                       count(*) filter (where status = 'blocked') as blocked
                  from public.recipe_imports where created_at > now() - interval '30 days'
                 group by host order by count(*) filter (where status <> 'ok') desc, count(*) desc limit 25) s),
    'recent', (select coalesce(jsonb_agg(f order by f.created_at desc), '[]'::jsonb) from (
                 select created_at, host, url, status, missing, error
                   from public.recipe_imports where status <> 'ok'
                  order by created_at desc limit 20) f)
  );
$$;
revoke all on function public.import_stats() from public, anon, authenticated;
grant execute on function public.import_stats() to service_role;
