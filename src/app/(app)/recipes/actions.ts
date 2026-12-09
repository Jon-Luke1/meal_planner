"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseIngredients } from "@/lib/ingredients";
import { lookupRecipeNutrition } from "@/lib/nutrition-lookup";

const num = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : null;
};

const httpUrl = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return /^https?:\/\//i.test(s) ? s : null;
};

/**
 * Look up nutrition as part of saving, so a new recipe arrives with its macros.
 * Capped so a slow USDA API never holds up saving; anything unfinished can be refreshed on the recipe page.
 */
async function autoNutrition(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ingredients: Parameters<typeof lookupRecipeNutrition>[1],
) {
  if (!process.env.USDA_API_KEY || !ingredients.length) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const budget = new Promise((resolve) => (timer = setTimeout(resolve, 12_000)));
  await Promise.race([lookupRecipeNutrition(supabase, ingredients).catch(() => {}), budget]);
  clearTimeout(timer);
}

export async function createRecipe(_: string | null, formData: FormData) {
  const supabase = await createClient();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return "Title is required";

  const { data: recipe, error } = await supabase
    .from("recipes")
    .insert({
      title,
      description: String(formData.get("description") ?? "") || null,
      servings: num(formData.get("servings")) ?? 4,
      prep_minutes: num(formData.get("prep_minutes")),
      cook_minutes: num(formData.get("cook_minutes")),
      instructions: String(formData.get("instructions") ?? "") || null,
      source_url: httpUrl(formData.get("source_url")),
      image_url: httpUrl(formData.get("image_url")),
      tags: String(formData.get("tags") ?? "")
        .split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
    })
    .select("id")
    .single();
  if (error || !recipe) return error?.message ?? "Could not save recipe";

  const ingredients = parseIngredients(String(formData.get("ingredients") ?? ""));
  if (ingredients.length) {
    const { data: saved, error: ingError } = await supabase
      .from("recipe_ingredients")
      .insert(ingredients.map((i, position) => ({ recipe_id: recipe.id, position, ...i })))
      .select("id, name, quantity, unit");
    if (ingError) return ingError.message;
    await autoNutrition(supabase, saved ?? []);
  }
  revalidatePath("/recipes");
  redirect(`/recipes/${recipe.id}`);
}

export async function deleteRecipe(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("recipes").delete().eq("id", String(formData.get("id")));
  revalidatePath("/recipes");
  redirect("/recipes");
}

/** The recipe's share link token, creating it the first time. */
export async function getShareToken(recipeId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data: existing } = await supabase.from("recipe_shares").select("token").eq("recipe_id", recipeId).maybeSingle();
  if (existing) return existing.token;
  const { data } = await supabase.from("recipe_shares").insert({ recipe_id: recipeId }).select("token").single();
  return data?.token ?? null;
}
