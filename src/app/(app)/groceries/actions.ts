"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseIngredientLine } from "@/lib/ingredients";
import { addInto, baseName, mergeAmounts, normUnit, type Amount } from "@/lib/combine";

type Row = { id: string; name: string; quantity: number | null; unit: string | null };

/**
 * Add an amount of an ingredient to the list, folding it into an unchecked line for the same thing
 * when the units mix (1 cup + 2 tbsp flour → 1 1/8 cups). Otherwise it becomes its own line.
 */
async function addOrMerge(
  supabase: Awaited<ReturnType<typeof createClient>>,
  open: Row[],
  name: string,
  amount: Amount,
) {
  const base = baseName(name);
  for (const row of open) {
    if (baseName(row.name) !== base) continue;
    const sum = addInto({ quantity: row.quantity == null ? null : Number(row.quantity), unit: row.unit }, amount);
    if (!sum) continue;
    if (sum.quantity !== row.quantity || sum.unit !== row.unit) {
      await supabase.from("grocery_items").update(sum).eq("id", row.id);
      Object.assign(row, sum);
    }
    return;
  }
  const { data } = await supabase.from("grocery_items").insert({ name, ...amount }).select("id").single();
  if (data) open.push({ id: data.id, name, ...amount });
}

const openItems = async (supabase: Awaited<ReturnType<typeof createClient>>) =>
  ((await supabase.from("grocery_items").select("id, name, quantity, unit").eq("checked", false)).data ?? []) as Row[];

export async function addWeekToGroceries(formData: FormData) {
  const supabase = await createClient();
  const { data: entries } = await supabase
    .from("meal_plan_entries")
    .select("recipe_id")
    .gte("plan_date", String(formData.get("start")))
    .lte("plan_date", String(formData.get("end")))
    .not("recipe_id", "is", null);

  const recipeIds = (entries ?? []).map((e) => e.recipe_id as string);
  if (recipeIds.length) {
    const [{ data: ingredients }, open] = await Promise.all([
      supabase.from("recipe_ingredients").select("recipe_id, name, quantity, unit").in("recipe_id", recipeIds),
      openItems(supabase),
    ]);

    // A recipe planned twice counts twice.
    const counts = new Map<string, number>();
    recipeIds.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));

    // Same ingredient across recipes → one line ("yellow onion, diced" + "2 yellow onions" → 3 yellow onions).
    const needed = new Map<string, Amount[]>();
    for (const ing of ingredients ?? []) {
      const times = counts.get(ing.recipe_id) ?? 1;
      const base = baseName(ing.name);
      const amount = { quantity: ing.quantity == null ? null : Number(ing.quantity) * times, unit: normUnit(ing.unit) };
      needed.set(base, [...(needed.get(base) ?? []), amount]);
    }
    for (const [name, amounts] of needed) {
      for (const amount of mergeAmounts(amounts)) await addOrMerge(supabase, open, name, amount);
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

export async function removeGroceryItem(ids: string[]) {
  const supabase = await createClient();
  await supabase.from("grocery_items").delete().in("id", ids);
  revalidatePath("/groceries");
}

export async function clearChecked() {
  const supabase = await createClient();
  await supabase.from("grocery_items").delete().eq("checked", true);
  revalidatePath("/groceries");
}

export async function clearAllGroceries() {
  const supabase = await createClient();
  // The API requires a filter on deletes; this matches every row RLS lets us see.
  await supabase.from("grocery_items").delete().not("id", "is", null);
  revalidatePath("/groceries");
}
