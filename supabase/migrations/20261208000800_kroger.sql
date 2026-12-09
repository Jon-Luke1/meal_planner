-- Kroger cart integration.

-- Each person links their own Kroger account (tokens from Kroger's OAuth sign-in) and picks a store.
create table public.kroger_accounts (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  location_id text,
  location_name text,
  updated_at timestamptz not null default now()
);

alter table public.kroger_accounts enable row level security;

create policy "own kroger account" on public.kroger_accounts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.kroger_accounts to authenticated;

-- The Kroger product a household picked for a grocery item ("milk" → a specific gallon), reused next time.
create table public.kroger_product_choices (
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  item_key text not null,
  upc text not null,
  description text,
  brand text,
  size text,
  image_url text,
  updated_at timestamptz not null default now(),
  primary key (household_id, item_key)
);

alter table public.kroger_product_choices enable row level security;

create policy "household members full access" on public.kroger_product_choices
  for all using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

grant select, insert, update, delete on public.kroger_product_choices to authenticated;
