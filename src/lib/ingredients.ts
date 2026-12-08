const UNITS = new Set([
  "g", "kg", "mg", "oz", "lb", "lbs", "ml", "l", "cup", "cups", "tbsp", "tsp",
  "tablespoon", "tablespoons", "teaspoon", "teaspoons", "pinch", "can", "cans",
  "clove", "cloves", "slice", "slices", "bunch", "pkg", "package",
]);

export type ParsedIngredient = {
  name: string;
  quantity: number | null;
  unit: string | null;
};

function parseQty(s: string): number | null {
  let total = 0;
  for (const part of s.trim().split(/\s+/)) {
    if (/^\d+\/\d+$/.test(part)) {
      const [a, b] = part.split("/").map(Number);
      total += a / b;
    } else if (/^\d*\.?\d+$/.test(part)) {
      total += Number(part);
    } else {
      return null;
    }
  }
  return total > 0 ? total : null;
}

/** "2 cups flour" -> {quantity: 2, unit: "cups", name: "flour"}; "salt" -> {name: "salt"} */
export function parseIngredientLine(line: string): ParsedIngredient | null {
  const text = line.trim();
  if (!text) return null;
  const m = text.match(/^((?:\d+\s+)?\d+\/\d+|\d*\.?\d+)\s*(.*)$/);
  if (!m) return { name: text, quantity: null, unit: null };
  const quantity = parseQty(m[1]);
  const rest = m[2].trim();
  const [first, ...others] = rest.split(/\s+/);
  if (first && UNITS.has(first.toLowerCase().replace(/\.$/, "")) && others.length) {
    return { name: others.join(" "), quantity, unit: first.toLowerCase().replace(/\.$/, "") };
  }
  return { name: rest || text, quantity, unit: null };
}

export function parseIngredients(block: string): ParsedIngredient[] {
  return block
    .split("\n")
    .map(parseIngredientLine)
    .filter((x): x is ParsedIngredient => x !== null);
}

export function formatQty(q: number | null | undefined): string {
  if (q == null) return "";
  return String(Math.round(q * 100) / 100);
}
