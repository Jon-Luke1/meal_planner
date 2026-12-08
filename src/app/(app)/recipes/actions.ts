"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseIngredients } from "@/lib/ingredients";

const num = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : null;
};

const httpUrl = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return /^https?:\/\//i.test(s) ? s : null;
};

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
      source_url: String(formData.get("source_url") ?? "") || null,
      image_url: httpUrl(formData.get("image_url")),
      tags: String(formData.get("tags") ?? "")
        .split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
    })
    .select("id")
    .single();
  if (error || !recipe) return error?.message ?? "Could not save recipe";

  const ingredients = parseIngredients(String(formData.get("ingredients") ?? ""));
  if (ingredients.length) {
    const { error: ingError } = await supabase.from("recipe_ingredients").insert(
      ingredients.map((i, position) => ({ recipe_id: recipe.id, position, ...i })),
    );
    if (ingError) return ingError.message;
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
