import Link from "next/link";
import GroceryList from "@/components/GroceryList";
import { createClient } from "@/lib/supabase/server";

export default async function GroceriesPage() {
  const supabase = await createClient();
  const [{ data: items }, { data: history }] = await Promise.all([
    supabase
      .from("grocery_items")
      .select("id, name, quantity, unit, checked, note, recipes")
      .order("created_at"),
    // Everything this household has added or bought, most-added first.
    supabase
      .from("grocery_history")
      .select("name, times_added, last_purchased_at")
      .order("times_added", { ascending: false })
      .order("last_added_at", { ascending: false })
      .limit(500),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Groceries</h1>
        {items?.some((i) => !i.checked) && (
          <Link href="/groceries/kroger" className="btn-ghost !py-1.5 text-sm">🛒 Send to Kroger</Link>
        )}
      </div>
      <GroceryList
        items={(items ?? []).map((i) => ({ ...i, quantity: i.quantity == null ? null : Number(i.quantity) }))}
        history={(history ?? []).map((h) => ({
          name: h.name,
          timesAdded: h.times_added,
          lastPurchased: h.last_purchased_at,
        }))}
      />
    </div>
  );
}
