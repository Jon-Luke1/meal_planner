-- Nutrition estimates per recipe ingredient, matched against USDA FoodData Central.
-- Macros are stored per 100 g of the matched food; the app multiplies by `grams`.
alter table public.recipe_ingredients
  add column if not exists fdc_id integer,
  add column if not exists food_name text,
  add column if not exists grams numeric,
  add column if not exists kcal_100g numeric,
  add column if not exists protein_100g numeric,
  add column if not exists carbs_100g numeric,
  add column if not exists fat_100g numeric,
  -- matched: food + grams found; no_amount: food found but grams unknown;
  -- unmatched: no food found; skipped: no quantity (e.g. "salt to taste"), not counted.
  add column if not exists nutrition_status text
    check (nutrition_status in ('matched', 'no_amount', 'unmatched', 'skipped')),
  add column if not exists nutrition_updated_at timestamptz;
