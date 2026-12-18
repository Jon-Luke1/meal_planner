import NewRecipeForm from "./NewRecipeForm";
import { firstUrl } from "@/lib/links";
import { requireHousehold } from "@/lib/household";
import { accessFor, recipeLimit, unlimited } from "@/lib/billing";
import { RecipeLimitCard } from "@/components/RecipeLimit";

/**
 * `?url=` comes from "Import Recipe Link"; `url`/`text`/`title` also come from the
 * Android share sheet (manifest share_target), which often puts the link inside `text`.
 */
export default async function NewRecipePage({ searchParams }: PageProps<"/recipes/new">) {
  const [sp, { supabase, household }] = await Promise.all([searchParams, requireHousehold()]);
  // Free plan and no room left: say so up front, before they fill in a whole recipe.
  if (!unlimited(accessFor(household))) {
    const { count } = await supabase.from("recipes").select("id", { count: "exact", head: true });
    const limit = recipeLimit(household);
    if ((count ?? 0) >= limit) return <RecipeLimitCard count={count ?? 0} limit={limit} code={household.share_code} />;
  }
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const initialUrl = firstUrl(one(sp.url), one(sp.text), one(sp.title)) ?? undefined;
  return <NewRecipeForm key={initialUrl} initialUrl={initialUrl} householdId={household.id} />;
}
