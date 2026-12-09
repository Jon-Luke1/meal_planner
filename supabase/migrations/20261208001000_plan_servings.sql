-- How many servings to make for a planned meal. Null means the recipe's own serving count.
-- The grocery list scales ingredient amounts by planned servings / recipe servings.
alter table public.meal_plan_entries
  add column if not exists servings int check (servings between 1 and 100);
