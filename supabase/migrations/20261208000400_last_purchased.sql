-- Track when each item was last checked off ("purchased"), and make item names
-- consistent (lower-case, single spaces) wherever the history is written.

alter table public.grocery_history
  add column last_purchased_at timestamptz,
  add column prev_purchased_at timestamptz;

-- Re-define the existing function so names are normalised the same way as the app does.
create or replace function public.record_grocery_add(item_name text)
returns void
language sql
as $$
  insert into public.grocery_history (name)
  select n from (select lower(regexp_replace(trim(item_name), '\s+', ' ', 'g')) as n) x
  where n <> ''
  on conflict (household_id, name)
  do update set times_added = public.grocery_history.times_added + 1,
                last_added_at = now();
$$;

-- Item was checked off. Creates a history row if needed (times_added = 0 means
-- "bought, but never added by hand", so it is searchable but not a quick-add suggestion).
create function public.record_grocery_purchase(item_name text)
returns void
language sql
as $$
  insert into public.grocery_history (name, times_added, last_purchased_at)
  select n, 0, now() from (select lower(regexp_replace(trim(item_name), '\s+', ' ', 'g')) as n) x
  where n <> ''
  on conflict (household_id, name)
  do update set prev_purchased_at = public.grocery_history.last_purchased_at,
                last_purchased_at = now();
$$;

-- Item was un-checked (e.g. a mis-tap): restore the previous purchase time.
create function public.undo_grocery_purchase(item_name text)
returns void
language sql
as $$
  update public.grocery_history
  set last_purchased_at = prev_purchased_at,
      prev_purchased_at = null
  where name = lower(regexp_replace(trim(item_name), '\s+', ' ', 'g'))
    and last_purchased_at is not null;
$$;

revoke all on function public.record_grocery_purchase(text), public.undo_grocery_purchase(text)
  from public, anon;
grant execute on function public.record_grocery_purchase(text), public.undo_grocery_purchase(text)
  to authenticated;
