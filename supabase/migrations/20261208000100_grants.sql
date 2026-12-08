-- Newer Supabase projects don't automatically let the API roles touch tables
-- created via SQL. Grant access explicitly; row-level security still decides
-- which rows each user can actually see or change.

grant usage on schema public to authenticated;

-- Households are created/joined only through the RPC functions.
grant select on public.households, public.household_members to authenticated;

grant select, insert, update, delete on
  public.recipes,
  public.recipe_ingredients,
  public.meal_plan_entries,
  public.grocery_items,
  public.pantry_items
to authenticated;
