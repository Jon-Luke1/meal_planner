/**
 * Nutrition estimates from USDA FoodData Central (public-domain data).
 * Pure helpers (gram conversion, macro math) plus a small API client.
 * The API key is read from USDA_API_KEY and sent in the X-Api-Key header.
 */

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

export type FoodMatch = {
  fdcId: number;
  description: string;
  per100g: Macros;
};

export type Portion = { text: string; amount: number; grams: number };

const API = "https://api.nal.usda.gov/fdc/v1";

// ───────── Units ─────────

const MASS_G: Record<string, number> = {
  g: 1, gram: 1, grams: 1, kg: 1000, mg: 0.001,
  oz: 28.3495, ounce: 28.3495, ounces: 28.3495,
  lb: 453.592, lbs: 453.592, pound: 453.592, pounds: 453.592,
};

// Volumes in millilitres, and the canonical portion word to look for in USDA portions.
const VOLUME: Record<string, { ml: number; word: "cup" | "tbsp" | "tsp" | "ml" }> = {
  cup: { ml: 240, word: "cup" }, cups: { ml: 240, word: "cup" },
  tbsp: { ml: 15, word: "tbsp" }, tablespoon: { ml: 15, word: "tbsp" }, tablespoons: { ml: 15, word: "tbsp" },
  tsp: { ml: 5, word: "tsp" }, teaspoon: { ml: 5, word: "tsp" }, teaspoons: { ml: 5, word: "tsp" },
  ml: { ml: 1, word: "ml" }, l: { ml: 1000, word: "ml" },
};

const PORTION_WORDS: Record<string, RegExp> = {
  cup: /\bcups?\b/i,
  tbsp: /\b(tbsp|tablespoons?)\b/i,
  tsp: /\b(tsp|teaspoons?)\b/i,
};

/**
 * Estimate grams for an ingredient amount using the matched food's USDA portions.
 * Returns null when the amount can't be converted (e.g. "1 can" with no can size).
 */
export function toGrams(
  quantity: number | null,
  unit: string | null,
  portions: Portion[],
  foodName = "",
): number | null {
  if (quantity == null) return null;
  const u = unit?.toLowerCase().replace(/\.$/, "") ?? null;

  if (u && MASS_G[u]) return quantity * MASS_G[u];
  if (u === "pinch") return quantity * 0.4;

  if (u && VOLUME[u]) {
    const { ml, word } = VOLUME[u];
    // Prefer a USDA portion for this exact measure, then derive from cup/tbsp/tsp.
    const perMl = gramsPerMl(portions, word) ?? densityHint(foodName);
    return quantity * ml * perMl;
  }

  // Count-like units ("2 cloves garlic", "3 slices bread") or bare counts ("3 eggs").
  if (u && /^cans?$/.test(u)) {
    const can = findPortion(portions, /\bcans?\b/i);
    return quantity * (can ? can.grams / can.amount : 400); // typical 14–15 oz can
  }
  const portion = u ? findPortion(portions, new RegExp(`\\b${u.replace(/s$/, "")}s?\\b`, "i")) : countPortion(portions);
  return portion ? quantity * (portion.grams / portion.amount) : null;
}

// Rough g/ml for foods whose USDA entry lacks cup/tbsp/tsp portions. Default: water.
const DENSITY: [RegExp, number][] = [
  [/\bflour\b/i, 0.53], [/\b(oats?|oatmeal)\b/i, 0.34], [/\bsugar/i, 0.85], [/\bhoney|syrup|molasses/i, 1.4],
  [/\boil\b/i, 0.92], [/\bbutter\b/i, 0.95], [/\brice\b/i, 0.78], [/\bcheese\b/i, 0.47],
  [/\b(nuts?|almonds?|walnuts?|pecans?)\b/i, 0.6], [/\b(spinach|kale|lettuce|greens|arugula)\b/i, 0.13],
];
function densityHint(foodName: string): number {
  return DENSITY.find(([re]) => re.test(foodName))?.[1] ?? 1;
}

function findPortion(portions: Portion[], re: RegExp): Portion | undefined {
  const hits = portions.filter((p) => p.amount > 0 && p.grams > 0 && re.test(p.text));
  // "1 cup, whipped" cream weighs half of "1 cup, fluid": prefer the plain measure.
  return hits.find((p) => !/(^|,\s*)whipped\b/i.test(p.text)) ?? hits[0];
}

function gramsPerMl(portions: Portion[], word: "cup" | "tbsp" | "tsp" | "ml"): number | null {
  const order: ("cup" | "tbsp" | "tsp")[] =
    word === "tsp" ? ["tsp", "tbsp", "cup"] : word === "tbsp" ? ["tbsp", "tsp", "cup"] : ["cup", "tbsp", "tsp"];
  for (const w of order) {
    const p = findPortion(portions, PORTION_WORDS[w]);
    if (p) return p.grams / p.amount / VOLUME[w].ml;
  }
  return null;
}

const VOLUME_OR_MASS = /\b(cups?|tbsp|tablespoons?|tsp|teaspoons?|fl oz|oz|ounces?|lbs?|pounds?|g|grams?|ml|quarts?|pints?)\b/i;

// Portions that are a piece of the item, not the whole thing ("slice, medium", "10 rings").
const PART_OF_ITEM = /\b(slices?|rings?|strips?|wedges?|chopped|sliced|diced|cubed|mashed|pieces?|florets?|spears?|leaf|leaves|stalks?|sprigs?)\b/i;

/** A typical single item: prefer "medium", then "large", then "whole"/"each", then any non-volume portion. */
function countPortion(portions: Portion[]): Portion | undefined {
  const items = portions.filter(
    (p) => p.amount > 0 && p.grams > 0 && !VOLUME_OR_MASS.test(p.text) && !PART_OF_ITEM.test(p.text),
  );
  return (
    items.find((p) => /\bmedium\b/i.test(p.text)) ??
    items.find((p) => /\blarge\b/i.test(p.text)) ??
    items.find((p) => /\b(whole|each|item|piece)\b/i.test(p.text)) ??
    items[0]
  );
}

// ───────── Macro math ─────────

export type IngredientNutrition = {
  grams: number | null;
  kcal_100g: number | null;
  protein_100g: number | null;
  carbs_100g: number | null;
  fat_100g: number | null;
  nutrition_status: string | null;
};

export function ingredientMacros(i: IngredientNutrition): Macros | null {
  if (i.nutrition_status !== "matched" || i.grams == null) return null;
  const f = Number(i.grams) / 100;
  return {
    kcal: Number(i.kcal_100g ?? 0) * f,
    protein: Number(i.protein_100g ?? 0) * f,
    carbs: Number(i.carbs_100g ?? 0) * f,
    fat: Number(i.fat_100g ?? 0) * f,
  };
}

export function sumMacros(list: (Macros | null)[]): Macros {
  return list.reduce<Macros>(
    (t, m) => (m ? { kcal: t.kcal + m.kcal, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat } : t),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/** Per-serving macros for a recipe, or null if nothing has been counted yet. */
export function perServing(ingredients: IngredientNutrition[], servings: number | null): Macros | null {
  const counted = ingredients.map(ingredientMacros).filter(Boolean);
  if (!counted.length) return null;
  const t = sumMacros(counted);
  const n = servings && servings > 0 ? servings : 1;
  return { kcal: t.kcal / n, protein: t.protein / n, carbs: t.carbs / n, fat: t.fat / n };
}

/** "434 cal · 37g protein · 37g carbs · 14g fat" */
export function macroLine(m: Macros): string {
  const r = Math.round;
  return `${r(m.kcal)} cal · ${r(m.protein)}g protein · ${r(m.carbs)}g carbs · ${r(m.fat)}g fat`;
}

// ───────── Search query clean-up ─────────

const DESCRIPTORS =
  /\b(fresh(ly)?|chopped|minced|diced|sliced|grated|shredded|crushed|ground black|finely|roughly|thinly|large|medium|small|extra[- ]virgin|boneless|skinless|peeled|softened|melted|room temperature|to taste|divided|optional|packed|heaping|about|plus more|for serving|for garnish|fillets?|drained|rinsed)\b/gi;

/** "2 large boneless skinless chicken thighs, cut into strips" name → "chicken thighs" */
export function searchQuery(name: string): string {
  return name
    .replace(/\([^)]*\)/g, " ")
    .split(/,| or /i)[0]
    .replace(DESCRIPTORS, " ")
    .replace(/[^a-z0-9%\s-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// ───────── API ─────────

type ApiNutrient = { nutrientId?: number; value?: number; amount?: number; nutrient?: { id: number } };

function nutrientValue(list: ApiNutrient[], ...ids: number[]): number | null {
  for (const id of ids) {
    const n = list.find((x) => (x.nutrientId ?? x.nutrient?.id) === id);
    const v = n?.value ?? n?.amount;
    if (typeof v === "number") return v;
  }
  return null;
}

/** Per-100 g macros. Energy: kcal (1008), else Atwater specific/general (2048/2047). */
export function macrosFrom(list: ApiNutrient[]): Macros | null {
  const kcal = nutrientValue(list, 1008, 2048, 2047);
  if (kcal == null) return null;
  return {
    kcal,
    protein: nutrientValue(list, 1003) ?? 0,
    carbs: nutrientValue(list, 1005, 1050) ?? 0,
    fat: nutrientValue(list, 1004, 1085) ?? 0,
  };
}

export const sing = (w: string) =>
  w.replace(/(ies)$/, "y").replace(/(oes|ches|shes|sses)$/, (m) => m.slice(0, -2)).replace(/([^s])s$/, "$1");
export const words = (t: string) => t.toLowerCase().split(/[^a-z0-9%]+/).filter(Boolean).map(sing);

// Words that mark a processed/variant food. Penalised unless the ingredient itself mentions them.
const VARIANT = new Set(
  ("dried dehydrated powder flour dessert candy candie snack chip stick bread cracker bagel babyfood toddler infant " +
   "fast restaurant supplement mix puffed glutinous substitute skin yolk white condensed dry cube bouillon salad " +
   "pancake frozen breaded rotisserie ghee clarified oil juice canned cooked roasted baked fried grilled boiled " +
   "stewed braised microwaved prepared imitation spread sauce soup paste seasoned sweetened unsweetened lowfat " +
   "nonfat reduced light fat-free dietetic cereal bar beverage drink nectar concentrate pickled smoked " +
   "mcdonald burger king wendy subway taco bell kfc school lunch").split(" "),
);
const STAPLE_BONUS = new Set(["raw", "whole", "fresh", "fluid", "regular", "salted", "enriched", "plain"]);

/**
 * Rank a USDA food against the ingredient. USDA's own relevance is weak (e.g. "potatoes" → potato bread),
 * so prefer foods whose name starts with the ingredient's main word and avoid variants it didn't ask for.
 */
export function score(desc: string, index: number, query: string): number {
  const q = words(query);
  const qs = new Set(q);
  const head = q[q.length - 1];
  const segs = desc.toLowerCase().split(",").map((x) => words(x).join(" "));
  const d = words(desc);
  let s = -index * 0.05;
  if (segs[0] === head || segs[0] === q.join(" ")) s += 6;
  else if (head && words(segs[0]).includes(head)) s += 3;
  for (const w of qs) s += d.includes(w) ? 2 : -4; // "coconut milk" must not become sheep's milk
  for (const w of new Set(d)) {
    if (qs.has(w)) continue;
    if (VARIANT.has(w)) s -= 3;
    else if (STAPLE_BONUS.has(w)) s += 1;
    else s -= 0.4; // fewer extra words = more generic match
  }
  return s;
}

/**
 * Common staples pinned to a specific USDA SR Legacy food (SR entries carry good portion sizes).
 * Keys are the cleaned, singularised ingredient name (see `searchQuery` + `words`).
 */
export const PINNED: Record<string, number> = {
  "olive oil": 171413, "extra virgin olive oil": 171413, "vegetable oil": 171411, "canola oil": 172336, oil: 171411,
  milk: 171265, "whole milk": 171265, "2% milk": 171267,
  butter: 173410, "salted butter": 173410, "unsalted butter": 173430,
  sugar: 169655, "granulated sugar": 169655, "white sugar": 169655, "brown sugar": 168833, "light brown sugar": 168833,
  flour: 168894, "all purpose flour": 168894, "white flour": 168894,
  "chicken broth": 174536, "chicken stock": 174536, "beef broth": 171538, "beef stock": 171538,
  "vegetable broth": 171583, "vegetable stock": 171583,
  "canned tomato": 170051, "tomato paste": 170459,
  potato: 170026, "russet potato": 170027, "red potato": 170029, "yellow potato": 170028,
  spaghetti: 169736, pasta: 169736, penne: 169736, macaroni: 169736, linguine: 169736, fettuccine: 169736, rigatoni: 169736,
  "ground beef": 174036, "chicken breast": 171077, "chicken thigh": 173627,
  "soy sauce": 174277, pea: 170016, "frozen pea": 170016, "green pea": 170016,
  garlic: 169230, "garlic clove": 169230, onion: 170000, "yellow onion": 170000,
  rice: 168877, "white rice": 168877, "long grain rice": 168877,
  "parmesan cheese": 171247, parmesan: 171247, "heavy cream": 170859, "heavy whipping cream": 170859,
  "sour cream": 171257, "cream cheese": 173418, mayonnaise: 171009, mayo: 171009,
  "black bean": 175188, "black pepper": 170931, pepper: 170931, "baking soda": 175040, "baking powder": 172804,
  "vanilla extract": 173471, vanilla: 173471,
  tomato: 170457, "roma tomato": 170457, salmon: 175167, bacon: 168277, "coconut milk": 170173,
  tortilla: 175037, "flour tortilla": 175037, "corn tortilla": 175036, broccoli: 170379,
};

export function pinnedId(name: string, unit: string | null): number | null {
  const key = words(searchQuery(name)).join(" ");
  if (unit && /^cans?$/i.test(unit)) {
    const canned = PINNED[`canned ${key.split(" ").pop()}`];
    if (canned) return canned;
  }
  return PINNED[key] ?? null;
}

export class NutritionError extends Error {}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const key = process.env.USDA_API_KEY;
  if (!key) throw new NutritionError("Nutrition lookup isn't set up yet (USDA_API_KEY is missing).");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "X-Api-Key": key, "Content-Type": "application/json", ...init?.headers },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (res.status === 429) throw new NutritionError("The nutrition database is busy. Try again in a few minutes.");
  if (res.status === 401 || res.status === 403) throw new NutritionError("The USDA API key was rejected. Check USDA_API_KEY.");
  if (!res.ok) throw new NutritionError(`Nutrition lookup failed (${res.status}).`);
  return res.json() as Promise<T>;
}

type SearchFood = { fdcId: number; description: string; foodNutrients: ApiNutrient[] };

export async function searchFoods(query: string, limit = 6): Promise<FoodMatch[]> {
  const q = query.trim();
  if (!q) return [];
  const data = await api<{ foods?: SearchFood[] }>("/foods/search", {
    method: "POST",
    body: JSON.stringify({ query: q, dataType: ["Foundation", "SR Legacy"], pageSize: 50 }),
  });
  return (data.foods ?? [])
    .map((f, i) => ({ f, s: score(f.description, i, q), m: macrosFrom(f.foodNutrients) }))
    .filter((x) => x.m)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(({ f, m }) => ({ fdcId: f.fdcId, description: f.description, per100g: m! }));
}

type FoodDetail = {
  fdcId: number;
  description: string;
  foodNutrients?: ApiNutrient[];
  foodPortions?: {
    amount?: number;
    gramWeight?: number;
    modifier?: string;
    portionDescription?: string;
    measureUnit?: { name?: string; abbreviation?: string };
  }[];
};

export function portionsFrom(d: FoodDetail): Portion[] {
  return (d.foodPortions ?? []).map((p) => {
    const unitName = p.measureUnit?.name && p.measureUnit.name !== "undetermined" ? p.measureUnit.name : "";
    return {
      text: [unitName, p.modifier, p.portionDescription].filter(Boolean).join(" "),
      amount: p.amount && p.amount > 0 ? p.amount : 1,
      grams: p.gramWeight ?? 0,
    };
  });
}

export async function getFood(fdcId: number): Promise<{ match: FoodMatch | null; portions: Portion[] }> {
  const d = await api<FoodDetail>(`/food/${fdcId}`);
  const m = macrosFrom(d.foodNutrients ?? []);
  return {
    match: m ? { fdcId: d.fdcId, description: d.description, per100g: m } : null,
    portions: portionsFrom(d),
  };
}

const MASS_UNIT = /^(g|grams?|kg|mg|oz|ounces?|lbs?|pounds?)$/i;

/** Grams for an amount of a specific food, fetching its USDA portions only when needed. */
export async function gramsForFood(
  match: FoodMatch,
  quantity: number | null,
  unit: string | null,
  portions?: Portion[],
): Promise<number | null> {
  if (quantity == null) return null;
  if (unit && MASS_UNIT.test(unit)) return toGrams(quantity, unit, []);
  return toGrams(quantity, unit, portions ?? (await getFood(match.fdcId)).portions, match.description);
}

/** Best USDA food for a recipe ingredient line, plus its estimated grams. */
export async function matchIngredient(
  name: string,
  quantity: number | null,
  unit: string | null,
): Promise<{ match: FoodMatch; grams: number | null } | null> {
  const pinned = pinnedId(name, unit);
  if (pinned) {
    const { match, portions } = await getFood(pinned);
    if (match) return { match, grams: await gramsForFood(match, quantity, unit, portions) };
  }
  const q = searchQuery(name);
  const canned = unit && /^cans?$/i.test(unit) && !/\bcanned\b/.test(q);
  const [match] = (canned ? await searchFoods(`canned ${q}`, 1) : []).concat(await searchFoods(q, 1));
  if (!match) return null;
  return { match, grams: await gramsForFood(match, quantity, unit) };
}
