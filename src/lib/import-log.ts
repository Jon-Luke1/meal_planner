import { createAdminClient } from "@/lib/supabase/admin";
import type { ImportedRecipe } from "@/lib/recipe-import";

export type ImportStatus = "ok" | "partial" | "no_recipe" | "blocked" | "error";

/** Which useful parts an imported recipe came without. Missing ingredients, steps or photo count as "partial". */
export function missingParts(r: ImportedRecipe): string[] {
  const missing: string[] = [];
  if (!r.ingredients.trim()) missing.push("ingredients");
  if (!r.instructions.trim()) missing.push("instructions");
  if (!r.image_url) missing.push("photo");
  if (!r.servings) missing.push("servings");
  if (!r.prep_minutes && !r.cook_minutes) missing.push("time");
  return missing;
}
export const isPartial = (missing: string[]) => missing.some((m) => m === "ingredients" || m === "instructions" || m === "photo");

/**
 * Notes how an "Import Recipe Link" went for that website (never who imported it), for the owner's
 * import report at /analytics. Needs the service role key; skipped without it. Never throws.
 */
export async function logImport(url: string, status: ImportStatus, missing: string[] = [], error?: string) {
  let host: string;
  let page: string;
  try {
    const u = new URL(url.trim());
    if (!/^https?:$/.test(u.protocol)) return;
    host = u.hostname.replace(/^www\./, "").toLowerCase();
    page = `${u.origin}${u.pathname}`.slice(0, 500); // no query string, which can carry tracking ids
  } catch {
    return; // not a web address at all: nothing to learn about a site
  }
  try {
    await createAdminClient().from("recipe_imports").insert({
      host, url: page, status, missing, error: error?.slice(0, 300) ?? null,
    });
  } catch {
    // The report must never get in the way of importing.
  }
}
