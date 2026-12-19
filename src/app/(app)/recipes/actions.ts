"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseIngredients } from "@/lib/ingredients";
import { lookupRecipeNutrition } from "@/lib/nutrition-lookup";
import { isRecipeLimitError, RECIPE_LIMIT_MESSAGE } from "@/lib/billing";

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
  if (isRecipeLimitError(error?.message)) return RECIPE_LIMIT_MESSAGE;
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

/**
 * Permanently rescale a recipe to a new serving count: every ingredient amount (and its nutrition grams)
 * is multiplied by new ÷ old servings, so per-serving nutrition stays the same.
 */
export async function saveRecipeServings(recipeId: string, servings: number): Promise<{ ok: boolean; error?: string }> {
  const target = Math.round(servings);
  if (!Number.isFinite(target) || target < 1 || target > 100) return { ok: false, error: "Pick between 1 and 100 servings." };
  const supabase = await createClient();
  const { data: recipe } = await supabase
    .from("recipes")
    .select("servings, recipe_ingredients(id, quantity, grams)")
    .eq("id", recipeId)
    .maybeSingle();
  if (!recipe) return { ok: false, error: "Recipe not found." };
  if (recipe.servings === target) return { ok: true };

  const factor = target / recipe.servings;
  const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;
  const results = await Promise.all([
    supabase.from("recipes").update({ servings: target }).eq("id", recipeId),
    ...recipe.recipe_ingredients
      .filter((i: { quantity: number | null; grams: number | null }) => i.quantity != null || i.grams != null)
      .map((i: { id: string; quantity: number | null; grams: number | null }) =>
        supabase.from("recipe_ingredients").update({
          quantity: i.quantity == null ? null : round(Number(i.quantity) * factor, 3),
          grams: i.grams == null ? null : round(Number(i.grams) * factor, 1),
        }).eq("id", i.id),
      ),
  ]);
  if (results.some((r) => r.error)) return { ok: false, error: "Couldn't save every change. Try again." };
  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/recipes");
  return { ok: true };
}

/**
 * Remembers Recipes list/grid: a cookie so this phone renders it straight away, and the
 * account so a new device picks it up too. Being a server action, it also clears the cached
 * copy of the Recipes tab, so switching tabs and back shows the new choice.
 */
export async function saveRecipeView(view: "list" | "grid") {
  if (view !== "list" && view !== "grid") return;
  (await cookies()).set("recipe_view", view, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
  const supabase = await createClient();
  await supabase.auth.updateUser({ data: { recipe_view: view } });
}

/** Rates a saved recipe 1–5 stars for this household, or clears the rating (null). */
export async function rateRecipe(recipeId: string, rating: number | null): Promise<{ ok: boolean }> {
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("recipes").update({ rating }).eq("id", recipeId);
  if (error) return { ok: false };
  revalidatePath("/recipes");
  return { ok: true };
}
