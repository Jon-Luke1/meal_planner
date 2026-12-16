/**
 * Turns recipe text copied from a web page (title, ingredients, steps) into form fields.
 * Used when a site doesn't let the importer read it: the user copies the recipe in their
 * browser and pastes it here. Recipe cards nearly always have "Ingredients" and
 * "Instructions" (or "Directions", "Method"…) headings, which split the text.
 */

export type PastedRecipe = {
  title: string;
  ingredients: string;
  instructions: string;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
};

const INGREDIENTS = /^ingredients?\b[\s:]*$/i;
const INSTRUCTIONS = /^(instructions?|directions?|method|steps|preparation|how to make( it)?)\b[\s:]*$/i;
// Sections after the steps that aren't part of the recipe.
const STOP = /^(notes?|recipe notes|nutrition( information| facts)?|video|did you make this|keyword|course|cuisine|equipment|tried this recipe|rate this recipe|share)\b/i;
// Recipe-card buttons and labels copied along with the text.
const JUNK = /^(print( recipe)?|pin( recipe)?|save( recipe)?|rate( this)?( recipe)?|jump to recipe|cook mode|prevent your screen from going dark|units?|us|metric|1x|2x|3x|★+|☆+|[\d.]+ from \d+ (votes|reviews|ratings)|scale|servings?|yield|author:?.*)$/i;
const BULLET = /^[\s▢☐◻□•·▪●○◦\-*–—✓✔]+/;

/** Minutes from "1 hour 15 minutes", "1 hr 15 mins", "45 min", "PT1H15M"-style text. */
export function minutesFrom(text: string): number | null {
  const h = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
  const m = text.match(/(\d+)\s*(?:minutes?|mins?|m)\b/i);
  if (!h && !m) return null;
  const total = Math.round((h ? parseFloat(h[1]) * 60 : 0) + (m ? parseInt(m[1], 10) : 0));
  return total > 0 && total < 7 * 24 * 60 ? total : null;
}

function timeFor(lines: string[], label: RegExp): number | null {
  for (let i = 0; i < lines.length; i++) {
    if (!label.test(lines[i])) continue;
    // "Prep Time: 15 minutes" on one line, or the label on one line and the value on the next.
    const rest = lines[i].replace(label, "");
    return minutesFrom(rest) ?? (lines[i + 1] ? minutesFrom(lines[i + 1]) : null);
  }
  return null;
}

function servingsFrom(lines: string[]): number | null {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(?:servings?|serves|yields?|makes)\b[\s:]*(\d+)/i);
    if (m) return parseInt(m[1], 10);
    if (/^(servings?|serves|yields?)[\s:]*$/i.test(lines[i])) {
      const next = lines[i + 1]?.match(/^(\d+)/);
      if (next) return parseInt(next[1], 10);
    }
  }
  return null;
}

/** Returns null when there's no Ingredients heading to go on. */
export function parsePastedRecipe(text: string): PastedRecipe | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\u00a0/g, " ").trim())
    .filter(Boolean);

  const ing = lines.findIndex((l) => INGREDIENTS.test(l));
  if (ing < 0) return null;
  const insRel = lines.slice(ing + 1).findIndex((l) => INSTRUCTIONS.test(l));
  const ins = insRel < 0 ? -1 : ing + 1 + insRel;

  const ingredientLines = lines
    .slice(ing + 1, ins < 0 ? undefined : ins)
    .map((l) => l.replace(BULLET, "").trim())
    // Drop sub-headings like "For the sauce:" and card buttons.
    .filter((l) => l && !/:$/.test(l) && !JUNK.test(l) && !STOP.test(l));

  const steps: string[] = [];
  if (ins >= 0) {
    for (const raw of lines.slice(ins + 1)) {
      if (STOP.test(raw)) break;
      const l = raw.replace(BULLET, "").replace(/^(step\s*)?\d+[.)]\s*/i, "").trim();
      if (l && !JUNK.test(l)) steps.push(l);
    }
  }

  // The title: the first plausible line before the ingredients (skipping buttons, times, ratings).
  const before = lines.slice(0, ing);
  const title =
    before.find(
      (l) =>
        l.length >= 3 &&
        l.length <= 120 &&
        !JUNK.test(l) &&
        !/\b(prep|cook|total|time|servings?|yield|calories|course|cuisine)\b/i.test(l) &&
        !/^\d/.test(l),
    ) ?? "";

  return {
    title,
    ingredients: ingredientLines.join("\n"),
    instructions: steps.join("\n\n"),
    servings: servingsFrom(lines),
    prep_minutes: timeFor(lines, /^prep(aration)?\s*time[\s:]*/i),
    cook_minutes: timeFor(lines, /^cook(ing)?\s*time[\s:]*/i),
  };
}
