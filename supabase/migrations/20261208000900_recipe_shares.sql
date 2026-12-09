-- Recipe sharing by link, share links as invitations, and free-trial tracking.

-- ───────── Share links ─────────
-- One link per recipe; anyone holding the token can view the recipe (via get_shared_recipe).
create table public.recipe_shares (
  token uuid primary key default gen_random_uuid(),
  recipe_id uuid not null unique references public.recipes(id) on delete cascade,
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.recipe_shares enable row level security;

create policy "household members full access" on public.recipe_shares
  for all using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

grant select, insert, delete on public.recipe_shares to authenticated;

-- Copies remember which share they came from, so opening a link twice doesn't duplicate the recipe.
alter table public.recipes add column if not exists copied_from_share uuid;
create unique index if not exists recipes_one_copy_per_share
  on public.recipes (household_id, copied_from_share) where copied_from_share is not null;

-- ───────── Viewing a shared recipe (works signed out) ─────────
create function public.get_shared_recipe(share_token uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'title', r.title,
    'description', r.description,
    'servings', r.servings,
    'prep_minutes', r.prep_minutes,
    'cook_minutes', r.cook_minutes,
    'instructions', r.instructions,
    'source_url', r.source_url,
    'image_url', r.image_url,
    'tags', r.tags,
    'ingredients', coalesce((
      select jsonb_agg(jsonb_build_object('name', i.name, 'quantity', i.quantity, 'unit', i.unit) order by i.position)
      from public.recipe_ingredients i where i.recipe_id = r.id
    ), '[]'::jsonb)
  )
  from public.recipe_shares s
  join public.recipes r on r.id = s.recipe_id
  where s.token = share_token;
$$;
revoke all on function public.get_shared_recipe(uuid) from public;
grant execute on function public.get_shared_recipe(uuid) to anon, authenticated;

-- ───────── Saving a shared recipe into your own household ─────────
-- Returns the recipe id to open: the original (if it's already yours), an earlier copy, or a new copy.
create function public.save_shared_recipe(share_token uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  hid uuid := public.current_household_id();
  src public.recipes;
  copy_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if hid is null then raise exception 'no household'; end if;

  select r.* into src from public.recipe_shares s join public.recipes r on r.id = s.recipe_id
  where s.token = share_token;
  if not found then raise exception 'share not found'; end if;

  if src.household_id = hid then
    return jsonb_build_object('id', src.id, 'copied', false);
  end if;

  select id into copy_id from public.recipes where household_id = hid and copied_from_share = share_token;
  if found then return jsonb_build_object('id', copy_id, 'copied', false); end if;

  insert into public.recipes (household_id, title, description, servings, prep_minutes, cook_minutes,
                              instructions, source_url, image_url, tags, copied_from_share)
  values (hid, src.title, src.description, src.servings, src.prep_minutes, src.cook_minutes,
          src.instructions, src.source_url, src.image_url, src.tags, share_token)
  returning id into copy_id;

  insert into public.recipe_ingredients (recipe_id, household_id, name, quantity, unit, position,
    fdc_id, food_name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status, nutrition_updated_at)
  select copy_id, hid, name, quantity, unit, position,
    fdc_id, food_name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status, nutrition_updated_at
  from public.recipe_ingredients where recipe_id = src.id;

  return jsonb_build_object('id', copy_id, 'copied', true);
end;
$$;
revoke all on function public.save_shared_recipe(uuid) from public, anon;
grant execute on function public.save_shared_recipe(uuid) to authenticated;

-- ───────── Share links work as invitations ─────────
-- Someone holding a valid share link may add their own email to the invite list, then sign up.
create function public.allow_email_via_share(share_token uuid, new_email text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.recipe_shares where token = share_token) then
    return false;
  end if;
  if new_email is null or new_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return false;
  end if;
  insert into public.allowed_emails (email, note)
  values (lower(trim(new_email)), 'via recipe share ' || share_token)
  on conflict (email) do nothing;
  return true;
end;
$$;
revoke all on function public.allow_email_via_share(uuid, text) from public;
grant execute on function public.allow_email_via_share(uuid, text) to anon, authenticated;

-- ───────── Free trial ─────────
-- Households created from now on get 14 days; existing households (yours) stay without a trial end.
alter table public.households add column if not exists trial_ends_at timestamptz;
alter table public.households alter column trial_ends_at set default (now() + interval '14 days');
