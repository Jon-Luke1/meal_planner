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
export function toGrams(quantity: number | null, unit: string | null, portions: Portion[]): number | null {
  if (quantity == null) return null;
  const u = unit?.toLowerCase().replace(/\.$/, "") ?? null;

  if (u && MASS_G[u]) return quantity * MASS_G[u];
  if (u === "pinch") return quantity * 0.4;

  if (u && VOLUME[u]) {
    const { ml, word } = VOLUME[u];
    // Prefer a USDA portion for this exact measure, then derive from cup/tbsp/tsp.
    const perMl = gramsPerMl(portions, word);
    return quantity * ml * (perMl ?? 1); // fallback: water density
  }

  // Count-like units ("2 cloves garlic", "3 slices bread") or bare counts ("3 eggs").
  const portion = u ? findPortion(portions, new RegExp(`\\b${u.replace(/s$/, "")}s?\\b`, "i")) : countPortion(portions);
  return portion ? quantity * (portion.grams / portion.amount) : null;
}

function findPortion(portions: Portion[], re: RegExp): Portion | undefined {
  return portions.find((p) => p.amount > 0 && p.grams > 0 && re.test(p.text));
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

/** A typical single item: prefer "medium", then "large", then "whole"/"each", then any non-volume portion. */
function countPortion(portions: Portion[]): Portion | undefined {
  const items = portions.filter((p) => p.amount > 0 && p.grams > 0 && !VOLUME_OR_MASS.test(p.text));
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

// ───────── Search query clean-up ─────────

const DESCRIPTORS =
  /\b(fresh(ly)?|chopped|minced|diced|sliced|grated|shredded|crushed|ground black|finely|roughly|thinly|large|medium|small|extra[- ]virgin|boneless|skinless|peeled|softened|melted|room temperature|to taste|divided|optional|packed|heaping|about|plus more|for serving|for garnish)\b/gi;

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

const AVOID = /\b(babyfood|baby food|infant|fast foods?|restaurant|school lunch|formulated bar)\b/i;

/** Rank: USDA's own relevance, nudged away from baby food/restaurant items and toward raw basics. */
function score(desc: string, index: number, query: string): number {
  let s = -index;
  if (AVOID.test(desc)) s -= 20;
  if (/\braw\b/i.test(desc) && !/\b(cooked|roasted|baked|fried|grilled)\b/i.test(query)) s += 2;
  const first = desc.split(",")[0].toLowerCase();
  if (query.split(" ").some((w) => first.startsWith(w.replace(/s$/, "")))) s += 3;
  return s;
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
    body: JSON.stringify({ query: q, dataType: ["Foundation", "SR Legacy"], pageSize: 15 }),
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
