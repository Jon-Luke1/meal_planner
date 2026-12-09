import type { Macros } from "./nutrition";

/** Share of calories (whole percents) from protein, carbs and fat. */
export type MacroSplit = { protein: number; carbs: number; fat: number };

export const MACRO_KEYS = ["protein", "carbs", "fat"] as const;
export const DEFAULT_SPLIT: MacroSplit = { protein: 30, carbs: 40, fat: 30 };
/** A recipe matches when each macro is within this many percentage points of the target. */
export const MACRO_TOLERANCE = 10;
export const MACRO_STEP = 5;

/**
 * Calorie shares from the macro grams (4 / 4 / 9 kcal per gram), so the three always add to 100
 * even when the recorded calorie total differs a little. Null when there's too little to judge.
 */
export function macroShares(m: Macros | null): MacroSplit | null {
  if (!m) return null;
  const p = m.protein * 4, c = m.carbs * 4, f = m.fat * 9;
  const total = p + c + f;
  if (!(total > 20)) return null;
  return { protein: (p / total) * 100, carbs: (c / total) * 100, fat: (f / total) * 100 };
}

export function matchesSplit(shares: MacroSplit | null, target: MacroSplit, tolerance = MACRO_TOLERANCE): boolean {
  return !!shares && MACRO_KEYS.every((k) => Math.abs(shares[k] - target[k]) <= tolerance);
}

/** Whole multiples of 5, each at least 5, adding up to 100. */
export function isValidSplit(t: unknown): t is MacroSplit {
  if (!t || typeof t !== "object") return false;
  const s = t as Record<string, unknown>;
  const vals = MACRO_KEYS.map((k) => s[k]);
  return (
    vals.every((v) => typeof v === "number" && Number.isInteger(v) && v >= MACRO_STEP && v % MACRO_STEP === 0) &&
    (vals as number[]).reduce((a, b) => a + b, 0) === 100
  );
}
