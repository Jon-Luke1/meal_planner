import type { SupabaseClient } from "@supabase/supabase-js";
import { addInto, baseName, normUnit, type Amount } from "@/lib/combine";
import { parseIngredientLine } from "@/lib/ingredients";

/** An unchecked line on the grocery list. */
export type OpenRow = { id: string; name: string; quantity: number | null; unit: string | null; recipes: string[] };

/**
 * The household's unchecked list lines. `householdId` is for the server acting without a signed-in
 * session (Alexa); with the person's own client, row-level security already scopes it (pass null).
 */
export async function openListItems(db: SupabaseClient, householdId: string | null): Promise<OpenRow[]> {
  let q = db.from("grocery_items").select("id, name, quantity, unit, recipes").eq("checked", false);
  if (householdId) q = q.eq("household_id", householdId);
  return ((await q).data ?? []) as OpenRow[];
}

/**
 * Add an amount of an ingredient to the list, folding it into an unchecked line for the same thing
 * when the units mix (1 cup + 2 tbsp flour → 1 1/8 cups). Otherwise it becomes its own line.
 */
export async function addOrMergeInto(
  db: SupabaseClient,
  householdId: string | null,
  open: OpenRow[],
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
      await db.from("grocery_items").update({ ...sum, recipes: allRecipes }).eq("id", row.id);
      Object.assign(row, sum, { recipes: allRecipes });
    }
    return;
  }
  const { data } = await db
    .from("grocery_items")
    .insert({ name, ...amount, recipes, ...(householdId ? { household_id: householdId } : {}) })
    .select("id")
    .single();
  if (data) open.push({ id: data.id, name, ...amount, recipes });
}

/**
 * Adds typed or spoken lines ("2 lb chicken", "milk") to a household's list, merging with what's
 * there, and counts them for "frequent items". Returns the names added, as they'll appear.
 * For the server acting for a household (Alexa) with the service-role client.
 */
export async function addLinesForHousehold(db: SupabaseClient, householdId: string, lines: string[]): Promise<string[]> {
  const open = await openListItems(db, householdId);
  const added: string[] = [];
  for (const line of lines) {
    const parsed = parseIngredientLine(line.slice(0, 120));
    if (!parsed) continue;
    await addOrMergeInto(db, householdId, open, parsed.name, { quantity: parsed.quantity, unit: normUnit(parsed.unit) });
    await db.rpc("record_grocery_add_for", { hid: householdId, item_name: parsed.name });
    added.push(parsed.name);
  }
  return added;
}
