import type { SupabaseClient } from "@supabase/supabase-js";
import { matchIngredient, type FoodMatch } from "@/lib/nutrition";

// Server-side only: matches ingredients to USDA foods and saves the results.

export function columnsFor(match: FoodMatch, grams: number | null) {
  return {
    fdc_id: match.fdcId,
    food_name: match.description,
    grams: grams == null ? null : Math.round(grams * 10) / 10,
    kcal_100g: match.per100g.kcal,
    protein_100g: match.per100g.protein,
    carbs_100g: match.per100g.carbs,
    fat_100g: match.per100g.fat,
    nutrition_status: grams == null ? "no_amount" : "matched",
    nutrition_updated_at: new Date().toISOString(),
  };
}

/** Run with at most `n` lookups in flight, to stay polite to the USDA API. */
async function eachLimited<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) await fn(t);
  }));
}

type Ingredient = { id: string; name: string; quantity: number | null; unit: string | null };

/** Match each ingredient to a USDA food and save grams + macros. Throws NutritionError on API problems. */
export async function lookupRecipeNutrition(supabase: SupabaseClient, ingredients: Ingredient[]) {
  await eachLimited(ingredients, 4, async (ing) => {
    const now = new Date().toISOString();
    if (ing.quantity == null) {
      await supabase.from("recipe_ingredients")
        .update({ nutrition_status: "skipped", grams: null, nutrition_updated_at: now }).eq("id", ing.id);
      return;
    }
    const found = await matchIngredient(ing.name, ing.quantity, ing.unit);
    if (!found) {
      await supabase.from("recipe_ingredients").update({
        nutrition_status: "unmatched", fdc_id: null, food_name: null, grams: null, nutrition_updated_at: now,
      }).eq("id", ing.id);
      return;
    }
    await supabase.from("recipe_ingredients").update(columnsFor(found.match, found.grams)).eq("id", ing.id);
  });
}
