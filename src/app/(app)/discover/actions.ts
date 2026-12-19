"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isRecipeLimitError, RECIPE_LIMIT_MESSAGE } from "@/lib/billing";

export type AddPopularResult = { id: string; existing: boolean } | { error: string; limit?: boolean };

/** "Add to my recipes" on Popular this week: copies the recipe, ingredients and nutrition we already have. */
export async function addPopularRecipe(key: string): Promise<AddPopularResult> {
  if (typeof key !== "string" || !key || key.length > 600) return { error: "Couldn’t add that recipe." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_popular_recipe", { p_key: key });
  if (error) {
    if (isRecipeLimitError(error.message)) return { error: RECIPE_LIMIT_MESSAGE, limit: true };
    return { error: "Couldn’t add that recipe. Try again." };
  }
  revalidatePath("/recipes");
  revalidatePath("/discover");
  return data as { id: string; existing: boolean };
}
