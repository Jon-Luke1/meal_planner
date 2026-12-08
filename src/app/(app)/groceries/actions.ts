"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseIngredientLine } from "@/lib/ingredients";

const key = (name: string, unit: string | null) => `${name.trim().toLowerCase()}|${unit ?? ""}`;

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
    const [{ data: ingredients }, { data: existing }] = await Promise.all([
      supabase.from("recipe_ingredients").select("recipe_id, name, quantity, unit").in("recipe_id", recipeIds),
      supabase.from("grocery_items").select("id, name, quantity, unit").eq("checked", false),
    ]);

    // A recipe planned twice counts twice.
    const counts = new Map<string, number>();
    recipeIds.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));

    const needed = new Map<string, { name: string; unit: string | null; quantity: number | null }>();
    for (const ing of ingredients ?? []) {
      const times = counts.get(ing.recipe_id) ?? 1;
      const k = key(ing.name, ing.unit);
      const cur = needed.get(k);
      const add = ing.quantity == null ? null : Number(ing.quantity) * times;
      if (cur) cur.quantity = cur.quantity == null && add == null ? null : (cur.quantity ?? 0) + (add ?? 0);
      else needed.set(k, { name: ing.name, unit: ing.unit, quantity: add });
    }

    const existingByKey = new Map((existing ?? []).map((g) => [key(g.name, g.unit), g]));
    const inserts: { name: string; unit: string | null; quantity: number | null }[] = [];
    for (const [k, item] of needed) {
      const match = existingByKey.get(k);
      if (match && (item.quantity != null || match.quantity != null)) {
        await supabase.from("grocery_items")
          .update({ quantity: Number(match.quantity ?? 0) + (item.quantity ?? 0) })
          .eq("id", match.id);
      } else if (!match) {
        inserts.push(item);
      }
    }
    if (inserts.length) await supabase.from("grocery_items").insert(inserts);
  }
  revalidatePath("/groceries");
  redirect("/groceries");
}

export async function addGroceryItem(text: string) {
  const parsed = parseIngredientLine(text.slice(0, 120));
  if (!parsed) return;
  const supabase = await createClient();
  await Promise.all([
    supabase.from("grocery_items").insert(parsed),
    // Feeds the "frequent items" suggestions.
    supabase.rpc("record_grocery_add", { item_name: parsed.name }),
  ]);
  revalidatePath("/groceries");
}

export async function toggleGroceryItem(id: string, checked: boolean, name: string) {
  const supabase = await createClient();
  await Promise.all([
    supabase.from("grocery_items").update({ checked }).eq("id", id),
    // Checking off = purchased now; un-checking (a mis-tap) restores the previous time.
    checked
      ? supabase.rpc("record_grocery_purchase", { item_name: name })
      : supabase.rpc("undo_grocery_purchase", { item_name: name }),
  ]);
  revalidatePath("/groceries");
}

export async function removeGroceryItem(id: string) {
  const supabase = await createClient();
  await supabase.from("grocery_items").delete().eq("id", id);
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
