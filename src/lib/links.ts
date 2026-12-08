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

/** Recipe sites offered as quick filters in "Find recipes"; searched via a normal web search. */
export const RECIPE_SITES = [
  { name: "Allrecipes", domain: "allrecipes.com" },
  { name: "Serious Eats", domain: "seriouseats.com" },
  { name: "NYT Cooking", domain: "cooking.nytimes.com" },
  { name: "Budget Bytes", domain: "budgetbytes.com" },
  { name: "BBC Good Food", domain: "bbcgoodfood.com" },
  { name: "Simply Recipes", domain: "simplyrecipes.com" },
] as const;

export function recipeSearchUrl(query: string, domain?: string): string {
  const q = `${query.trim()} recipe${domain ? ` site:${domain}` : ""}`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}
