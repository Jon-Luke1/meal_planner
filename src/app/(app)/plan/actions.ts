"use server";

import { revalidatePath } from "next/cache";
import { planAutoPick } from "@/lib/autopick";
import { isValidSplit, macroShares, matchesSplit, MACRO_TOLERANCE, type MacroSplit } from "@/lib/macros";
import { perServing } from "@/lib/nutrition";
import { addDays } from "@/lib/dates";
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

const MEALS = ["breakfast", "lunch", "dinner", "snack"];

const cleanServings = (n: unknown) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v >= 1 && v <= 100 ? v : null;
};

export type RemovedMeal = {
  id: string;
  plan_date: string;
  meal: string;
  recipe_id: string | null;
  note: string | null;
  servings: number | null;
};

export async function removeMeal(id: string): Promise<RemovedMeal | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("meal_plan_entries")
    .delete()
    .eq("id", id)
    .select("id, plan_date, meal, recipe_id, note, servings")
    .maybeSingle();
  revalidatePath("/plan");
  revalidatePath("/");
  return data as RemovedMeal | null;
}

/** Undo for removeMeal: put the entry back as it was. */
export async function restoreMeal(m: RemovedMeal) {
  const supabase = await createClient();
  const { error } = await supabase.from("meal_plan_entries").upsert(
    {
      id: String(m.id),
      plan_date: String(m.plan_date),
      meal: MEALS.includes(m.meal) ? m.meal : "dinner",
      recipe_id: m.recipe_id ? String(m.recipe_id) : null,
      note: m.note == null ? null : String(m.note).slice(0, 200),
      servings: cleanServings(m.servings),
    },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (error) throw new Error("restore failed");
  revalidatePath("/plan");
  revalidatePath("/");
}

/** Change how many servings a planned meal makes (the − / + on the plan). */
export async function setMealServings(formData: FormData) {
  const servings = cleanServings(formData.get("servings"));
  if (!servings) return;
  const supabase = await createClient();
  await supabase.from("meal_plan_entries").update({ servings }).eq("id", String(formData.get("id")));
  revalidatePath("/plan");
  revalidatePath("/");
}
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type AutoPickResponse =
  | { ok: true; added: { id: string; date: string }[]; skipped: number }
  | { ok: false; error: string };

/** Randomly fills the chosen days with recipes (never overwrites an existing meal). */
export async function autoPickMeals(input: {
  days: string[];
  meal: string;
  tag: string | null;
  /** Only pick recipes within ±10 points of these calorie shares. */
  macros?: MacroSplit | null;
}): Promise<AutoPickResponse> {
  const days = [...new Set(input.days ?? [])];
  if (!days.length || days.length > 14 || !days.every((d) => ISO.test(d))) {
    return { ok: false, error: "Pick at least one day." };
  }
  if (!MEALS.includes(input.meal)) return { ok: false, error: "Unknown meal type." };
  const macros = input.macros ?? null;
  if (macros && !isValidSplit(macros)) return { ok: false, error: "Macro targets must add up to 100%." };

  const supabase = await createClient();
  let recipesQuery = supabase
    .from("recipes")
    .select("id, servings, recipe_ingredients(grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status)");
  if (input.tag) recipesQuery = recipesQuery.contains("tags", [input.tag]);

  const sorted = [...days].sort();
  const [{ data: recipes, error: rErr }, { data: nearby, error: eErr }] = await Promise.all([
    recipesQuery,
    // Everything planned within two weeks of the chosen days.
    supabase
      .from("meal_plan_entries")
      .select("plan_date, meal, recipe_id")
      .gte("plan_date", addDays(sorted[0], -14))
      .lte("plan_date", addDays(sorted[sorted.length - 1], 14)),
  ]);
  if (rErr || eErr) return { ok: false, error: "Couldn't load your recipes. Try again." };
  if (!recipes?.length) {
    return {
      ok: false,
      error: input.tag ? `No recipes are tagged “${input.tag}”.` : "Add some recipes first.",
    };
  }

  const pool = macros
    ? recipes.filter((r) => matchesSplit(macroShares(perServing(r.recipe_ingredients, r.servings)), macros))
    : recipes;
  if (!pool.length) {
    return {
      ok: false,
      error: `None of ${input.tag ? `your “${input.tag}” recipes` : "your recipes"} are within ${MACRO_TOLERANCE}% of ${macros!.protein}/${macros!.carbs}/${macros!.fat}. Try moving the targets a little.`,
    };
  }

  const { picks, skippedDays } = planAutoPick({
    recipeIds: pool.map((r) => r.id),
    days,
    takenDays: new Set((nearby ?? []).filter((e) => e.meal === input.meal).map((e) => e.plan_date)),
    recentRecipeIds: new Set((nearby ?? []).map((e) => e.recipe_id).filter(Boolean) as string[]),
  });
  if (!picks.length) return { ok: true, added: [], skipped: skippedDays.length };

  const { data: inserted, error } = await supabase
    .from("meal_plan_entries")
    .insert(picks.map((p) => ({ plan_date: p.date, meal: input.meal, recipe_id: p.recipeId })))
    .select("id, plan_date");
  if (error) return { ok: false, error: "Couldn't save the plan. Try again." };

  revalidatePath("/plan");
  revalidatePath("/");
  return {
    ok: true,
    added: (inserted ?? []).map((e) => ({ id: e.id, date: e.plan_date })),
    skipped: skippedDays.length,
  };
}

/** Removes the meals a previous auto-pick just added. */
export async function undoAutoPick(ids: string[]) {
  if (!ids.length) return;
  const supabase = await createClient();
  await supabase.from("meal_plan_entries").delete().in("id", ids);
  revalidatePath("/plan");
  revalidatePath("/");
}

/** Plan one recipe on one or more days (from a recipe page). */
export async function addRecipeToPlan(
  recipeId: string,
  dates: string[],
  meal: string,
  servings?: number,
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const days = [...new Set(dates)].filter((d) => ISO.test(d)).slice(0, 31);
  if (!recipeId || !days.length) return { ok: false, error: "Pick at least one day." };
  if (!MEALS.includes(meal)) return { ok: false, error: "Unknown meal." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("meal_plan_entries")
    .insert(days.map((plan_date) => ({ plan_date, meal, recipe_id: recipeId, servings: cleanServings(servings) })));
  if (error) return { ok: false, error: "Couldn't add to the plan. Try again." };
  revalidatePath("/plan");
  revalidatePath("/");
  return { ok: true, count: days.length };
}
