import { requireHousehold } from "@/lib/household";
import { EmptyState } from "@/components/Illustration";
import { formatQty } from "@/lib/ingredients";
import { addGroceryItem, clearChecked, toggleGroceryItem } from "./actions";

export default async function GroceriesPage() {
  const { supabase } = await requireHousehold();
  const { data: items } = await supabase
    .from("grocery_items")
    .select("id, name, quantity, unit, checked")
    .order("checked")
    .order("created_at");

  const hasChecked = items?.some((i) => i.checked);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Groceries</h1>
      <form action={addGroceryItem} className="flex gap-2">
        <input className="input" name="item" placeholder="Add item (e.g. 2 lb chicken)" required />
        <button className="btn">Add</button>
      </form>
      <ul className="flex flex-col gap-2">
        {items?.map((i) => (
          <li key={i.id}>
            <form action={toggleGroceryItem}>
              <input type="hidden" name="id" value={i.id} />
              <input type="hidden" name="checked" value={String(!i.checked)} />
              <button className={`card flex w-full items-center gap-3 text-left ${i.checked ? "opacity-50 line-through" : ""}`}>
                <span>{i.checked ? "☑" : "☐"}</span>
                <span>{[formatQty(i.quantity), i.unit, i.name].filter(Boolean).join(" ")}</span>
              </button>
            </form>
          </li>
        ))}
        {!items?.length && <EmptyState name="empty-groceries">Your list is empty. Plan some meals, then add the week’s ingredients.</EmptyState>}
      </ul>
      {hasChecked && (
        <form action={clearChecked}>
          <button className="btn-ghost w-full">Clear checked items</button>
        </form>
      )}
    </div>
  );
}
