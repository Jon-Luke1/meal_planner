"use server";

import { createClient } from "@/lib/supabase/server";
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
      return { ok: false, error: "Couldn't find a recipe on that page. Copy the recipe and paste it below instead.", paste: true };
    }
    return { ok: true, recipe };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Import failed.", paste: e instanceof BlockedError };
  }
}
