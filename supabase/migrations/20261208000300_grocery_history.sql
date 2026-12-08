-- Remembers items added by hand so the app can suggest frequent ones.

create table public.grocery_history (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.current_household_id()
    references public.households(id) on delete cascade,
  name text not null,
  times_added int not null default 1,
  last_added_at timestamptz not null default now(),
  unique (household_id, name)
);

alter table public.grocery_history enable row level security;

create policy "household members full access" on public.grocery_history
  for all using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

grant select, insert, update, delete on public.grocery_history to authenticated;

-- Counts one more add for an item (creating it the first time).
-- SECURITY INVOKER: row-level security still applies to the caller.
create function public.record_grocery_add(item_name text)
returns void
language sql
as $$
  insert into public.grocery_history (name)
  values (lower(trim(item_name)))
  on conflict (household_id, name)
  do update set times_added = public.grocery_history.times_added + 1,
                last_added_at = now();
$$;

revoke all on function public.record_grocery_add(text) from public, anon;
grant execute on function public.record_grocery_add(text) to authenticated;
