"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isPartial, logImport, missingParts } from "@/lib/import-log";
import { BlockedError, fetchHtml, parseRecipeFromHtml, type ImportedRecipe } from "@/lib/recipe-import";

export type ImportResult =
  | { ok: true; recipe: ImportedRecipe }
  | { ok: false; error: string; paste?: boolean };

export async function importRecipe(url: string): Promise<ImportResult> {
  // Only signed-in users may make the server fetch URLs.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  try {
    const { html, finalUrl } = await fetchHtml(url.trim());
    const recipe = parseRecipeFromHtml(html, finalUrl);
    if (!recipe) {
      after(() => logImport(finalUrl, "no_recipe"));
      return { ok: false, error: "Couldn't find a recipe on that page. Copy the recipe and paste it below instead.", paste: true };
    }
    const missing = missingParts(recipe);
    after(() => logImport(finalUrl, isPartial(missing) ? "partial" : "ok", missing));
    return { ok: true, recipe };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed.";
    // Typos and non-web links say nothing about a website, so they aren't logged.
    if (!/valid web address|Only http|isn't allowed/.test(message)) {
      after(() => logImport(url, e instanceof BlockedError ? "blocked" : "error", [], message));
    }
    return { ok: false, error: message, paste: e instanceof BlockedError };
  }
}
