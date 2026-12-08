"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addMeal(formData: FormData) {
  const supabase = await createClient();
  const recipeId = String(formData.get("recipe_id") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!recipeId && !note) return;
  await supabase.from("meal_plan_entries").insert({
    plan_date: String(formData.get("plan_date")),
    meal: String(formData.get("meal") || "dinner"),
    recipe_id: recipeId || null,
    note: note || null,
  });
  revalidatePath("/plan");
  revalidatePath("/");
}

export async function removeMeal(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("meal_plan_entries").delete().eq("id", String(formData.get("id")));
  revalidatePath("/plan");
  revalidatePath("/");
}
