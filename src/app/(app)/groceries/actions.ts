"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseIngredientLine } from "@/lib/ingredients";
import { addInto, baseName, family, mergeAmounts, normUnit, type Amount } from "@/lib/combine";

type Row = { id: string; name: string; quantity: number | null; unit: string | null; recipes: string[] };

/**
 * Add an amount of an ingredient to the list, folding it into an unchecked line for the same thing
 * when the units mix (1 cup + 2 tbsp flour → 1 1/8 cups). Otherwise it becomes its own line.
 */
async function addOrMerge(
  supabase: Awaited<ReturnType<typeof createClient>>,
  open: Row[],
  name: string,
  amount: Amount,
  /** Recipes this amount is for, remembered on the line so people can tell similar items apart. */
  recipes: string[] = [],
) {
  const base = baseName(name);
  for (const row of open) {
    if (baseName(row.name) !== base) continue;
    const sum = addInto({ quantity: row.quantity == null ? null : Number(row.quantity), unit: row.unit }, amount);
    if (!sum) continue;
    const allRecipes = [...new Set([...(row.recipes ?? []), ...recipes])];
    if (sum.quantity !== row.quantity || sum.unit !== row.unit || allRecipes.length !== (row.recipes ?? []).length) {
      await supabase.from("grocery_items").update({ ...sum, recipes: allRecipes }).eq("id", row.id);
      Object.assign(row, sum, { recipes: allRecipes });
    }
    return;
  }
  const { data } = await supabase.from("grocery_items").insert({ name, ...amount, recipes }).select("id").single();
  if (data) open.push({ id: data.id, name, ...amount, recipes });
}

const openItems = async (supabase: Awaited<ReturnType<typeof createClient>>) =>
  ((await supabase.from("grocery_items").select("id, name, quantity, unit, recipes").eq("checked", false)).data ?? []) as Row[];

export async function addWeekToGroceries(formData: FormData) {
  const supabase = await createClient();
  const { data: entries } = await supabase
    .from("meal_plan_entries")
    .select("recipe_id, servings, recipes(title, servings)")
    .gte("plan_date", String(formData.get("start")))
    .lte("plan_date", String(formData.get("end")))
    .not("recipe_id", "is", null);

  const recipeIds = (entries ?? []).map((e) => e.recipe_id as string);
  if (recipeIds.length) {
    const [{ data: ingredients }, open] = await Promise.all([
      supabase.from("recipe_ingredients").select("recipe_id, name, quantity, unit").in("recipe_id", recipeIds),
      openItems(supabase),
    ]);

    // How many batches of each recipe: a recipe planned twice counts twice, and a meal planned for
    // 6 servings of a 4-serving recipe counts 1.5.
    const counts = new Map<string, number>();
    const titles = new Map<string, string>();
    for (const e of entries ?? []) {
      const recipe = Array.isArray(e.recipes) ? e.recipes[0] : e.recipes;
      if (recipe?.title) titles.set(e.recipe_id as string, recipe.title);
      const base = recipe?.servings && recipe.servings > 0 ? recipe.servings : 1;
      const scale = e.servings ? e.servings / base : 1;
      counts.set(e.recipe_id as string, (counts.get(e.recipe_id as string) ?? 0) + scale);
    }

    // Same ingredient across recipes → one line ("yellow onion, diced" + "2 yellow onions" → 3 yellow onions).
    const needed = new Map<string, Amount[]>();
    const forRecipes = new Map<string, Set<string>>();
    for (const ing of ingredients ?? []) {
      const times = counts.get(ing.recipe_id) ?? 1;
      const base = baseName(ing.name);
      const amount: Amount = { quantity: ing.quantity == null ? null : Number(ing.quantity) * times, unit: normUnit(ing.unit) };
      // Scaled counts round up to whole items (4.5 eggs → 5); cups and pounds keep their fractions.
      const fam = family(amount);
      if (amount.quantity != null && fam !== "volume" && fam !== "mass") amount.quantity = Math.ceil(amount.quantity - 0.01);
      needed.set(base, [...(needed.get(base) ?? []), amount]);
      const title = titles.get(ing.recipe_id);
      if (title) forRecipes.set(base, (forRecipes.get(base) ?? new Set()).add(title));
    }
    for (const [name, amounts] of needed) {
      const recipes = [...(forRecipes.get(name) ?? [])].sort();
      for (const amount of mergeAmounts(amounts)) await addOrMerge(supabase, open, name, amount, recipes);
    }
  }
  revalidatePath("/groceries");
  redirect("/groceries");
}

export async function addGroceryItem(text: string) {
  const parsed = parseIngredientLine(text.slice(0, 120));
  if (!parsed) return;
  const supabase = await createClient();
  await Promise.all([
    openItems(supabase).then((open) =>
      addOrMerge(supabase, open, parsed.name, { quantity: parsed.quantity, unit: normUnit(parsed.unit) }),
    ),
    // Feeds the "frequent items" suggestions.
    supabase.rpc("record_grocery_add", { item_name: parsed.name }),
  ]);
  revalidatePath("/groceries");
}

/** Check/uncheck a list line. A combined line can stand for several rows, so this takes all their ids. */
export async function toggleGroceryItem(ids: string[], checked: boolean, name: string) {
  const supabase = await createClient();
  await Promise.all([
    supabase.from("grocery_items").update({ checked }).in("id", ids),
    // Checking off = purchased now; un-checking (a mis-tap) restores the previous time.
    checked
      ? supabase.rpc("record_grocery_purchase", { item_name: name })
      : supabase.rpc("undo_grocery_purchase", { item_name: name }),
  ]);
  revalidatePath("/groceries");
}

/** Save a note on a list line (every row it stands for gets the same note; blank clears it). */
export async function setGroceryNote(ids: string[], note: string) {
  if (!ids.length) return;
  const clean = note.trim().slice(0, 200) || null;
  const supabase = await createClient();
  await supabase.from("grocery_items").update({ note: clean }).in("id", ids);
  revalidatePath("/groceries");
}

/** A grocery row as removed, kept on the phone for a few seconds so Undo can put it back. */
export type RemovedGrocery = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  checked: boolean;
  note: string | null;
  recipes: string[];
  created_at: string;
};
const REMOVED_COLUMNS = "id, name, quantity, unit, checked, note, recipes, created_at";

export async function removeGroceryItem(ids: string[]): Promise<RemovedGrocery[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("grocery_items").delete().in("id", ids).select(REMOVED_COLUMNS);
  revalidatePath("/groceries");
  return (data ?? []) as RemovedGrocery[];
}

/** Undo: put removed rows back as they were (same ids, so a second tap does nothing). */
export async function restoreGroceryItems(rows: RemovedGrocery[]) {
  const clean = rows.slice(0, 500).map((r) => ({
    id: String(r.id),
    name: String(r.name).slice(0, 200),
    quantity: r.quantity == null ? null : Number(r.quantity),
    unit: r.unit == null ? null : String(r.unit).slice(0, 40),
    checked: Boolean(r.checked),
    note: r.note == null ? null : String(r.note).slice(0, 200),
    recipes: Array.isArray(r.recipes) ? r.recipes.map(String).slice(0, 50) : [],
    created_at: String(r.created_at),
  }));
  if (!clean.length) return;
  const supabase = await createClient();
  const { error } = await supabase.from("grocery_items").upsert(clean, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error("restore failed");
  revalidatePath("/groceries");
}

/** Forgets items from this household's history, so they stop showing in Quick add and suggestions. */
export type ForgottenHistory = {
  name: string;
  times_added: number;
  last_added_at: string;
  last_purchased_at: string | null;
  prev_purchased_at: string | null;
};

export async function forgetHistoryItems(names: string[]): Promise<ForgottenHistory[]> {
  const clean = names.filter((n) => typeof n === "string" && n.length <= 200).slice(0, 20);
  if (!clean.length) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("grocery_history")
    .delete()
    .in("name", clean)
    .select("name, times_added, last_added_at, last_purchased_at, prev_purchased_at");
  revalidatePath("/groceries");
  return (data ?? []) as ForgottenHistory[];
}

/** Undo for forgetHistoryItems: bring the items back with their counts and dates. */
export async function restoreHistoryItems(rows: ForgottenHistory[]) {
  const clean = rows.slice(0, 20).map((r) => ({
    name: String(r.name).slice(0, 200),
    times_added: Math.max(0, Math.round(Number(r.times_added) || 0)),
    last_added_at: String(r.last_added_at),
    last_purchased_at: r.last_purchased_at == null ? null : String(r.last_purchased_at),
    prev_purchased_at: r.prev_purchased_at == null ? null : String(r.prev_purchased_at),
  }));
  if (!clean.length) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("grocery_history")
    .upsert(clean, { onConflict: "household_id,name", ignoreDuplicates: true });
  if (error) throw new Error("restore failed");
  revalidatePath("/groceries");
}

export async function clearChecked(): Promise<RemovedGrocery[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("grocery_items").delete().eq("checked", true).select(REMOVED_COLUMNS);
  revalidatePath("/groceries");
  return (data ?? []) as RemovedGrocery[];
}

export async function clearAllGroceries() {
  const supabase = await createClient();
  // The API requires a filter on deletes; this matches every row RLS lets us see.
  await supabase.from("grocery_items").delete().not("id", "is", null);
  revalidatePath("/groceries");
}
