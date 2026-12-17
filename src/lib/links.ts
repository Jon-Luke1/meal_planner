/** Pull the first http(s) link out of shared/copied text (share sheets often put the URL in `text`). */
export function firstUrl(...texts: (string | null | undefined)[]): string | null {
  for (const t of texts) {
    const m = t?.match(/https?:\/\/[^\s<>"']+/i);
    if (m) {
      try {
        return new URL(m[0].replace(/[).,;!?]+$/, "")).toString();
      } catch {
        /* not a real URL, keep looking */
      }
    }
  }
  return null;
}

/** "www.seriouseats.com/…" → "seriouseats.com", for crediting a recipe's source. */
export function sourceHost(url: string): string | null {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.hostname.replace(/^www\./, "") || null : null;
  } catch {
    return null;
  }
}

/** Recipe sites offered as quick filters on the Discover tab; searched via a normal web search. */
export const RECIPE_SITES = [
  { name: "Allrecipes", domain: "allrecipes.com" },
  { name: "Food Network", domain: "foodnetwork.com" },
  { name: "Taste of Home", domain: "tasteofhome.com" },
  { name: "Delish", domain: "delish.com" },
  { name: "Simply Recipes", domain: "simplyrecipes.com" },
  { name: "Budget Bytes", domain: "budgetbytes.com" },
  { name: "Skinnytaste", domain: "skinnytaste.com" },
  { name: "EatingWell", domain: "eatingwell.com" },
  { name: "Serious Eats", domain: "seriouseats.com" },
  { name: "Bon Appétit", domain: "bonappetit.com" },
  { name: "NYT Cooking", domain: "cooking.nytimes.com" },
  { name: "BBC Good Food", domain: "bbcgoodfood.com" },
] as const;

/** One-tap searches for when you don't know what you want yet. */
export const RECIPE_IDEAS = [
  "Weeknight chicken",
  "Sheet-pan dinner",
  "Slow cooker",
  "30-minute pasta",
  "Vegetarian",
  "Soup",
  "Make-ahead lunch",
  "Easy dessert",
] as const;

export function recipeSearchUrl(query: string, domain?: string): string {
  // No search words but a site picked: just browse that site's recipes.
  const words = query.trim();
  const q = `${words ? `${words} recipe` : "recipes"}${domain ? ` site:${domain}` : ""}`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}
