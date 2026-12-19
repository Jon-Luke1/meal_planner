import Link from "next/link";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/Illustration";
import RecipeBrowser, { type BrowseRecipe, type RecipeView } from "@/components/RecipeBrowser";
import { macroLine, perServing } from "@/lib/nutrition";
import { addDays, todayISO } from "@/lib/dates";
import { requireHousehold } from "@/lib/household";
import { accessFor, recipeLimit, unlimited } from "@/lib/billing";
import { RecipeCount } from "@/components/RecipeLimit";

export default async function RecipesPage() {
  // The layout already guards the household; RLS scopes the data.
  const supabase = await createClient();
  const [{ household }, { data: recipes }, { data: recent }] = await Promise.all([
    requireHousehold(),
    supabase
      .from("recipes")
      .select("id, title, tags, prep_minutes, cook_minutes, image_url, servings, rating, recipe_ingredients(name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status)")
      .order("title"),
    // For "Not had lately": when each recipe was last on the plan (up to today).
    supabase
      .from("meal_plan_entries")
      .select("recipe_id, plan_date")
      .not("recipe_id", "is", null)
      .gte("plan_date", addDays(todayISO(), -90))
      .lte("plan_date", todayISO()),
  ]);

  const lastPlanned = new Map<string, string>();
  for (const e of recent ?? []) {
    const cur = lastPlanned.get(e.recipe_id!);
    if (!cur || e.plan_date > cur) lastPlanned.set(e.recipe_id!, e.plan_date);
  }

  const list: BrowseRecipe[] = (recipes ?? []).map((r) => {
    const macros = perServing(r.recipe_ingredients, r.servings);
    return {
      id: r.id,
      title: r.title,
      tags: r.tags ?? [],
      minutes: (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0),
      imageUrl: r.image_url,
      macros,
      macroText: macros ? macroLine(macros) : null,
      ingredients: r.recipe_ingredients.map((i: { name: string }) => i.name),
      lastPlanned: lastPlanned.get(r.id) ?? null,
      rating: r.rating,
    };
  });

  // This phone's choice first, then the one saved on the account (e.g. on a new device).
  const { data: claims } = await supabase.auth.getClaims();
  const saved = (await cookies()).get("recipe_view")?.value ?? claims?.claims.user_metadata?.recipe_view;
  const view: RecipeView = saved === "grid" ? "grid" : "list";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Recipes</h1>
        <Link href="/recipes/new" className="btn">+ New</Link>
      </div>
      {!unlimited(accessFor(household)) && <RecipeCount count={list.length} limit={recipeLimit(household)} />}
      {list.length ? (
        <RecipeBrowser recipes={list} initialView={view} />
      ) : (
        <EmptyState name="empty-recipes">
          No recipes yet. Add your first one, or <Link href="/discover" className="text-accent underline">find one on Discover</Link>.
        </EmptyState>
      )}
    </div>
  );
}
