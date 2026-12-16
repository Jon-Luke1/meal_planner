import { baseName, formatAmount, mergeAmounts, pluralize, type Amount } from "@/lib/combine";
import { capitalize } from "@/lib/grocery";

export type GroceryRow = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  checked: boolean;
  note?: string | null;
  recipes?: string[];
};

/** One row on screen: every list item for the same ingredient, amounts combined. */
export type Line = {
  key: string;
  base: string;
  ids: string[];
  name: string;
  label: string;
  amounts: Amount[];
  checked: boolean;
  /** Notes on the rows behind this line (usually one). */
  notes: string[];
  /** Recipes these rows were added for. */
  recipes: string[];
};

export function groceryLines(items: GroceryRow[]): Line[] {
  const byBase = new Map<string, GroceryRow[]>();
  for (const i of items) {
    const k = baseName(i.name);
    byBase.set(k, [...(byBase.get(k) ?? []), i]);
  }
  return [...byBase.entries()].map(([base, rows]) => {
    const amounts = mergeAmounts(rows);
    const text = amounts.map(formatAmount).filter(Boolean).join(" + ");
    const name = capitalize(pluralize(rows[0].name, amounts));
    return {
      key: `${rows[0].checked ? "x" : "o"}:${base}`,
      base,
      ids: rows.map((r) => r.id),
      name,
      label: text ? `${text} ${name}` : name,
      amounts,
      checked: rows[0].checked,
      notes: [...new Set(rows.map((r) => r.note?.trim()).filter((n): n is string => !!n))],
      recipes: [...new Set(rows.flatMap((r) => r.recipes ?? []))].sort(),
    };
  });
}
