-- Meal planner initial schema.
-- Every row belongs to a household; two (or more) users share one household.

create extension if not exists pgcrypto;

-- ───────── Households ─────────
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default encode(gen_random_bytes(5), 'hex'),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index on public.household_members (user_id);

-- True when the signed-in user belongs to the household.
-- SECURITY DEFINER avoids recursive RLS when policies reference household_members.
create function public.is_household_member(hid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;

-- The signed-in user's household (this app supports one per user).
create function public.current_household_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select household_id from public.household_members
  where user_id = auth.uid() limit 1;
$$;

create function public.create_household(household_name text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if public.current_household_id() is not null then
    raise exception 'already in a household';
  end if;
  insert into public.households (name) values (household_name) returning id into hid;
  insert into public.household_members (household_id, user_id) values (hid, auth.uid());
  return hid;
end;
$$;

create function public.join_household(code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if public.current_household_id() is not null then
    raise exception 'already in a household';
  end if;
  select id into hid from public.households where invite_code = lower(trim(code));
  if hid is null then raise exception 'invalid invite code'; end if;
  insert into public.household_members (household_id, user_id) values (hid, auth.uid());
  return hid;
end;
$$;

-- ───────── Recipes ─────────
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  title text not null,
  description text,
  servings int not null default 4 check (servings > 0),
  prep_minutes int,
  cook_minutes int,
  instructions text,
  source_url text,
  tags text[] not null default '{}',
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.recipes (household_id);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  name text not null,
  quantity numeric,
  unit text,
  position int not null default 0
);
create index on public.recipe_ingredients (recipe_id);
create index on public.recipe_ingredients (household_id);

-- ───────── Meal plan ─────────
create type public.meal_type as enum ('breakfast', 'lunch', 'dinner', 'snack');

create table public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  plan_date date not null,
  meal public.meal_type not null default 'dinner',
  recipe_id uuid references public.recipes(id) on delete cascade,
  note text,
  check (recipe_id is not null or note is not null)
);
create index on public.meal_plan_entries (household_id, plan_date);

-- ───────── Groceries ─────────
create table public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  name text not null,
  quantity numeric,
  unit text,
  checked boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.grocery_items (household_id);

-- ───────── Pantry (inventory; UI comes later) ─────────
create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  name text not null,
  quantity numeric,
  unit text,
  expires_on date,
  updated_at timestamptz not null default now()
);
create index on public.pantry_items (household_id);

-- ───────── Row-level security ─────────
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.meal_plan_entries enable row level security;
alter table public.grocery_items enable row level security;
alter table public.pantry_items enable row level security;

create policy "members read their household" on public.households
  for select using (public.is_household_member(id));

create policy "members read membership" on public.household_members
  for select using (public.is_household_member(household_id));

-- One policy per data table: full access for household members only.
do $$
declare t text;
begin
  foreach t in array array[
    'recipes','recipe_ingredients','meal_plan_entries','grocery_items','pantry_items'
  ] loop
    execute format(
      'create policy "household members full access" on public.%I
         for all using (public.is_household_member(household_id))
         with check (public.is_household_member(household_id))', t);
  end loop;
end $$;

-- Lock down the helper RPCs to signed-in users.
revoke all on function public.create_household(text), public.join_household(text) from public, anon;
grant execute on function public.create_household(text), public.join_household(text) to authenticated;
