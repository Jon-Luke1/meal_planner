/**
 * Combining grocery lines: "2 cloves garlic, minced" + "1 clove garlic" → "3 cloves garlic",
 * "1 cup flour" + "2 tbsp flour" → "1.13 cups flour". Also spots pantry staples (salt, pepper, oil…).
 */

export type Amount = { quantity: number | null; unit: string | null };

// ───────── Names ─────────

const PREP =
  /\b(freshly ground|fresh(ly)?|extra[- ]virgin|chopped|minced|diced|sliced|grated|shredded|crushed|cubed|julienned|trimmed|halved|quartered|finely|roughly|coarsely|thinly|large|medium|small|boneless|skinless|peeled|seeded|deveined|softened|melted|cold|warm|hot|room temperature|at room temperature|to taste|divided|optional|packed|heaping|level|about|approximately|plus more|for serving|for garnish|drained|rinsed|and rinsed|cut into.*|or more|as needed)\b/g;

const IRREGULAR: Record<string, string> = {
  leaves: "leaf", loaves: "loaf", knives: "knife", halves: "half", tomatoes: "tomato", potatoes: "potato",
  jalapenos: "jalapeno", mangoes: "mango", avocados: "avocado", radishes: "radish", peaches: "peach",
  cookies: "cookie", brownies: "brownie", smoothies: "smoothie", veggies: "veggie", pies: "pie",
  berries: "berry", cherries: "cherry", anchovies: "anchovy", chilies: "chili", chiles: "chile",
};
const KEEP_S = new Set(["hummus", "couscous", "asparagus", "molasses", "swiss", "brussels", "grits", "oats", "peas", "greens", "chips", "lentils", "beans", "noodles", "sprouts", "flakes", "herbs"]);

function singular(w: string): string {
  if (IRREGULAR[w]) return IRREGULAR[w];
  if (KEEP_S.has(w) || w.length < 4 || /ss$|us$|is$/.test(w)) return w;
  if (/ies$/.test(w)) return w.slice(0, -3) + "y";
  if (/(ches|shes|xes)$/.test(w)) return w.slice(0, -2);
  return w.replace(/s$/, "");
}

/** The thing you'd buy: "2 large yellow onions, diced (about 2 cups)" name → "yellow onion". */
export function baseName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(",")[0]
    .replace(PREP, " ")
    .replace(/[^a-z0-9%&'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return name.trim().toLowerCase();
  const words = cleaned
    .replace(/\bground (?=(black |white )?pepper$)/, "")
    .replace(/^(kosher|sea|table|fine|flaky|coarse) (?=salt$)/, "")
    .replace(/(?<!bay) (leaves|leaf|sprigs?)$/, "")
    .split(" ");
  words[words.length - 1] = singular(words[words.length - 1]);
  return words.join(" ");
}

// ───────── Units ─────────

const UNIT_ALIAS: Record<string, string> = {
  tablespoon: "tbsp", tablespoons: "tbsp", tbsps: "tbsp", tbs: "tbsp", tbl: "tbsp",
  teaspoon: "tsp", teaspoons: "tsp", tsps: "tsp",
  cups: "cup", c: "cup",
  pound: "lb", pounds: "lb", lbs: "lb",
  ounce: "oz", ounces: "oz",
  gram: "g", grams: "g", kilogram: "kg", kilograms: "kg",
  milliliter: "ml", milliliters: "ml", liter: "l", liters: "l",
  cloves: "clove", cans: "can", slices: "slice", bunches: "bunch", packages: "package", pkg: "package",
  heads: "head", sticks: "stick", jars: "jar", bags: "bag", pinches: "pinch",
};

export function normUnit(unit: string | null): string | null {
  if (!unit) return null;
  const u = unit.toLowerCase().replace(/\.$/, "");
  return UNIT_ALIAS[u] ?? u;
}

const VOLUME_TSP: Record<string, number> = { tsp: 1, tbsp: 3, cup: 48, ml: 0.202884, l: 202.884 };
const MASS_G: Record<string, number> = { g: 1, kg: 1000, mg: 0.001, oz: 28.3495, lb: 453.592 };

/** Amounts in the same family can be added together. */
export function family(a: Amount): string {
  if (a.quantity == null) return "none";
  const u = normUnit(a.unit);
  if (!u) return "count";
  if (VOLUME_TSP[u]) return "volume";
  if (MASS_G[u]) return "mass";
  return `unit:${u}`;
}

const round = (n: number) => Math.round(n * 100) / 100;

function sumFamily(list: Amount[]): Amount {
  const units = [...new Set(list.map((a) => normUnit(a.unit)))];
  const total = (table: Record<string, number>) =>
    list.reduce((t, a) => t + (a.quantity ?? 0) * table[normUnit(a.unit)!], 0);
  if (units.length === 1) {
    return { quantity: round(list.reduce((t, a) => t + (a.quantity ?? 0), 0)), unit: units[0] };
  }
  const fam = family(list[0]);
  if (fam === "volume") {
    const tsp = total(VOLUME_TSP);
    const unit = tsp >= 12 ? "cup" : tsp >= 3 ? "tbsp" : "tsp"; // ¼ cup and up reads best in cups
    return { quantity: round(tsp / VOLUME_TSP[unit]), unit };
  }
  if (fam === "mass") {
    const g = total(MASS_G);
    const metric = units.every((u) => u === "g" || u === "kg" || u === "mg");
    const unit = metric ? (g >= 1000 ? "kg" : "g") : g >= MASS_G.lb ? "lb" : "oz";
    return { quantity: round(g / MASS_G[unit]), unit };
  }
  return list[0];
}

/**
 * Merge amounts for one ingredient. Compatible units add up; incompatible ones stay separate
 * ("2 cloves + 1 tsp"). A line with no amount ("salt") adds nothing when others have one.
 */
export function mergeAmounts(list: Amount[]): Amount[] {
  const byFamily = new Map<string, Amount[]>();
  for (const a of list) {
    const f = family(a);
    byFamily.set(f, [...(byFamily.get(f) ?? []), a]);
  }
  const unknown = byFamily.get("none");
  byFamily.delete("none");
  const merged = [...byFamily.values()].map(sumFamily);
  return merged.length ? merged : unknown ? [{ quantity: null, unit: null }] : [];
}

/** Add `extra` into an existing amount, keeping the existing unit. Null if they don't mix. */
export function addInto(existing: Amount, extra: Amount): Amount | null {
  if (extra.quantity == null) return existing;
  if (existing.quantity == null) return extra;
  const f = family(existing);
  if (f !== family(extra)) return null;
  const eu = normUnit(existing.unit);
  if (f === "volume" || f === "mass") {
    const table = f === "volume" ? VOLUME_TSP : MASS_G;
    const add = (extra.quantity * table[normUnit(extra.unit)!]) / table[eu!];
    return { quantity: round(existing.quantity + add), unit: existing.unit };
  }
  return { quantity: round(existing.quantity + extra.quantity), unit: existing.unit };
}

const FRACTIONS: [number, string][] = [
  [1 / 8, "1/8"], [1 / 4, "1/4"], [1 / 3, "1/3"], [3 / 8, "3/8"], [1 / 2, "1/2"],
  [5 / 8, "5/8"], [2 / 3, "2/3"], [3 / 4, "3/4"], [7 / 8, "7/8"],
];

/** 1.125 → "1 1/8", 0.5 → "1/2", 2.4 → "2.4" */
export function fraction(n: number): string {
  const whole = Math.floor(n + 0.02);
  const rest = n - whole;
  if (rest < 0.02) return String(whole);
  const f = FRACTIONS.find(([v]) => Math.abs(v - rest) < 0.02);
  if (!f) return String(round(n));
  return whole ? `${whole} ${f[1]}` : f[1];
}

/** "3" + "yellow onion" → "yellow onions" (only for plain counts). */
export function pluralize(name: string, amounts: Amount[]): string {
  const one = amounts.length === 1 ? amounts[0] : null;
  if (!one || one.quantity == null || one.quantity <= 1 || one.unit || /s$/i.test(name)) return name;
  if (/[^aeiou]y$/i.test(name)) return name.slice(0, -1) + "ies";
  if (/(ch|sh|x|tomato|potato|mango)$/i.test(name)) return name + "es";
  return name + "s";
}

const PLURAL_UNITS = new Set(["cup", "clove", "can", "slice", "bunch", "package", "head", "stick", "jar", "bag", "pinch"]);

export function formatAmount(a: Amount): string {
  if (a.quantity == null) return "";
  const q = fraction(a.quantity);
  const u = normUnit(a.unit);
  if (!u) return q;
  const unit = PLURAL_UNITS.has(u) && a.quantity > 1 ? (u.endsWith("ch") ? `${u}es` : `${u}s`) : u;
  return `${q} ${unit}`;
}

// ───────── Staples ─────────

const STAPLES = [
  /^(kosher |sea |table |flaky |fine )?salt( and (black )?pepper)?$/,
  /^(freshly ground |ground )?(black |white )?pepper$/, /^peppercorn$/,
  /^water$/, /^(warm |cold |boiling )?water$/, /^ice( cube)?$/,
  /^(cooking|nonstick|non-stick) spray$/,
  /^(extra virgin |extra-virgin |light )?(olive|vegetable|canola|neutral|cooking) oil$/, /^oil$/,
  /^(granulated |white )?sugar$/, /^(light |dark )?brown sugar$/,
  /^(all-purpose|all purpose|plain)? ?flour$/,
  /^baking (soda|powder)$/, /^(pure )?vanilla( extract)?$/,
  /^(white|apple cider|red wine|white wine|rice|balsamic)? ?vinegar$/,
  /^(garlic|onion|chili|curry) powder$/, /^(smoked |sweet )?paprika$/, /^cayenne( pepper)?$/,
  /^(red pepper|chili) flake$/, /^crushed red pepper( flake)?$/,
  /^(dried |ground )?(cumin|oregano|cinnamon|nutmeg|turmeric|allspice)$/, // nearly always bought dried
  /^(dried|ground) (thyme|basil|rosemary|sage|coriander|ginger|cloves?|dill|parsley|marjoram|tarragon|mustard)$/,
  /^bay lea(f|ve)$/, /^italian seasoning$/,
];
const NOT_STAPLE = /\b(beef|turkey|pork|chicken|lamb|sausage)\b/;

/** Things most kitchens already have: shown apart so you can check before buying. */
export function isStaple(name: string): boolean {
  const n = baseName(name);
  return !NOT_STAPLE.test(n) && STAPLES.some((re) => re.test(n));
}
