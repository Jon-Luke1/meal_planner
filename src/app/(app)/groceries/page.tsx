import GroceryList from "@/components/GroceryList";
import { COMMON_ITEMS, normalizeName } from "@/lib/grocery";
import { createClient } from "@/lib/supabase/server";

export default async function GroceriesPage() {
  const supabase = await createClient();
  const [{ data: items }, { data: history }] = await Promise.all([
    supabase
      .from("grocery_items")
      .select("id, name, quantity, unit, checked")
      .order("created_at"),
    supabase
      .from("grocery_history")
      .select("name")
      .order("times_added", { ascending: false })
      .order("last_added_at", { ascending: false })
      .limit(30),
  ]);

  // The household's own frequent items first, then common staples to fill in.
  const seen = new Set<string>();
  const suggestions: string[] = [];
  for (const name of [...(history ?? []).map((h) => h.name), ...COMMON_ITEMS]) {
    const key = normalizeName(name);
    if (!seen.has(key)) {
      seen.add(key);
      suggestions.push(name);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Groceries</h1>
      <GroceryList
        items={(items ?? []).map((i) => ({ ...i, quantity: i.quantity == null ? null : Number(i.quantity) }))}
        suggestions={suggestions}
      />
    </div>
  );
}
