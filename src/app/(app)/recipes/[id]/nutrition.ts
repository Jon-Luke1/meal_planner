"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  NutritionError,
  getFood,
  searchFoods as usdaSearch,
  searchQuery,
  toGrams,
  type FoodMatch,
  type Portion,
} from "@/lib/nutrition";

type Result = { ok: true } | { ok: false; error: string };

const MASS_UNITS = /^(g|grams?|kg|mg|oz|ounces?|lbs?|pounds?)$/i;

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ? supabase : null;
}

function message(e: unknown) {
  return e instanceof NutritionError ? e.message : "Nutrition lookup failed. Try again in a moment.";
}

function columnsFor(match: FoodMatch, grams: number | null) {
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

async function gramsFor(fdcId: number, quantity: number | null, unit: string | null) {
  // Weights convert directly; volumes and counts need the food's USDA portion sizes.
  let portions: Portion[] = [];
  if (quantity != null && !(unit && MASS_UNITS.test(unit))) portions = (await getFood(fdcId)).portions;
  return toGrams(quantity, unit, portions);
}

/** Run with at most `n` lookups in flight, to stay polite to the USDA API. */
async function eachLimited<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) await fn(t);
  }));
}

/** Match every ingredient of a recipe to a USDA food and estimate its grams. */
export async function lookupNutrition(recipeId: string): Promise<Result> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: "Please sign in again." };

  const { data: ingredients, error } = await supabase
    .from("recipe_ingredients")
    .select("id, name, quantity, unit")
    .eq("recipe_id", recipeId);
  if (error || !ingredients) return { ok: false, error: "Couldn't load the ingredients." };

  try {
    await eachLimited(ingredients, 4, async (ing) => {
      const now = new Date().toISOString();
      if (ing.quantity == null) {
        await supabase.from("recipe_ingredients")
          .update({ nutrition_status: "skipped", grams: null, nutrition_updated_at: now }).eq("id", ing.id);
        return;
      }
      const [match] = await usdaSearch(searchQuery(ing.name), 1);
      if (!match) {
        await supabase.from("recipe_ingredients").update({
          nutrition_status: "unmatched", fdc_id: null, food_name: null, grams: null, nutrition_updated_at: now,
        }).eq("id", ing.id);
        return;
      }
      const grams = await gramsFor(match.fdcId, ing.quantity, ing.unit);
      await supabase.from("recipe_ingredients").update(columnsFor(match, grams)).eq("id", ing.id);
    });
  } catch (e) {
    revalidatePath(`/recipes/${recipeId}`); // keep whatever was saved before the failure
    return { ok: false, error: message(e) };
  }
  revalidatePath(`/recipes/${recipeId}`);
  return { ok: true };
}

/** Search USDA foods for the "pick a different match" picker. */
export async function searchFoodsAction(query: string): Promise<{ ok: true; foods: FoodMatch[] } | { ok: false; error: string }> {
  if (!(await signedIn())) return { ok: false, error: "Please sign in again." };
  try {
    return { ok: true, foods: await usdaSearch(query, 6) };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/** Use a specific USDA food for one ingredient (re-estimating grams for that food). */
export async function chooseFood(ingredientId: string, fdcId: number): Promise<Result> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: "Please sign in again." };
  const { data: ing } = await supabase
    .from("recipe_ingredients").select("id, recipe_id, quantity, unit").eq("id", ingredientId).maybeSingle();
  if (!ing) return { ok: false, error: "Ingredient not found." };
  try {
    const { match, portions } = await getFood(fdcId);
    if (!match) return { ok: false, error: "That food has no calorie data. Pick another." };
    const grams = ing.unit && MASS_UNITS.test(ing.unit) || ing.quantity == null
      ? toGrams(ing.quantity, ing.unit, [])
      : toGrams(ing.quantity, ing.unit, portions);
    await supabase.from("recipe_ingredients").update(columnsFor(match, grams)).eq("id", ingredientId);
  } catch (e) {
    return { ok: false, error: message(e) };
  }
  revalidatePath(`/recipes/${ing.recipe_id}`);
  return { ok: true };
}

/** Set the grams for one ingredient by hand (e.g. "1 can" → 400 g). Blank/0 means don't count it. */
export async function setGrams(ingredientId: string, grams: number | null): Promise<Result> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: "Please sign in again." };
  const { data: ing } = await supabase
    .from("recipe_ingredients").select("id, recipe_id, fdc_id").eq("id", ingredientId).maybeSingle();
  if (!ing) return { ok: false, error: "Ingredient not found." };
  const valid = grams != null && Number.isFinite(grams) && grams > 0;
  await supabase.from("recipe_ingredients").update({
    grams: valid ? Math.round(grams * 10) / 10 : null,
    nutrition_status: !ing.fdc_id ? "unmatched" : valid ? "matched" : "skipped",
    nutrition_updated_at: new Date().toISOString(),
  }).eq("id", ingredientId);
  revalidatePath(`/recipes/${ing.recipe_id}`);
  return { ok: true };
}
