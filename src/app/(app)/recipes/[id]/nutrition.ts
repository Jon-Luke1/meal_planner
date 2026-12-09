"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { NutritionError, getFood, gramsForFood, searchFoods as usdaSearch, type FoodMatch } from "@/lib/nutrition";
import { columnsFor, lookupRecipeNutrition } from "@/lib/nutrition-lookup";

type Result = { ok: true } | { ok: false; error: string };

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ? supabase : null;
}

function message(e: unknown) {
  return e instanceof NutritionError ? e.message : "Nutrition lookup failed. Try again in a moment.";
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
    await lookupRecipeNutrition(supabase, ingredients);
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
    const grams = await gramsForFood(match, ing.quantity, ing.unit, portions);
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
