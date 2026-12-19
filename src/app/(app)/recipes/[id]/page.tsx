import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatQty } from "@/lib/ingredients";
import { sourceHost } from "@/lib/links";
import NutritionPanel from "@/components/NutritionPanel";
import ScaledRecipe from "@/components/ScaledRecipe";
import ShareRecipe from "@/components/ShareRecipe";
import DeleteRecipe from "@/components/DeleteRecipe";
import RecipeRating from "@/components/RecipeRating";
import { addDays, todayISO } from "@/lib/dates";

export default async function RecipePage({ params, searchParams }: PageProps<"/recipes/[id]">) {
  const { id } = await params;
  const { saved } = await searchParams;
  // The layout already guards the household; RLS scopes the data.
  const supabase = await createClient();
  const today = todayISO();
  const [{ data: recipe }, { data: planned }, { data: share }] = await Promise.all([
    supabase
      .from("recipes")
      .select("*, recipe_ingredients(id, name, quantity, unit, position, fdc_id, food_name, grams, kcal_100g, protein_100g, carbs_100g, fat_100g, nutrition_status)")
      .eq("id", id)
      .maybeSingle(),
    // What's already planned over the next two weeks (a day either side covers time zones).
    supabase
      .from("meal_plan_entries")
      .select("plan_date, meal, note, recipes(title)")
      .gte("plan_date", addDays(today, -1))
      .lte("plan_date", addDays(today, 15)),
    supabase.from("recipe_shares").select("token").eq("recipe_id", id).maybeSingle(),
  ]);
  if (!recipe) notFound();

  const host = recipe.source_url ? sourceHost(recipe.source_url) : null;
  const ingredients = [...recipe.recipe_ingredients].sort((a, b) => a.position - b.position);

  return (
    <article className="flex flex-col gap-4">
      <Link href="/recipes" className="-mb-1 inline-flex w-fit items-center gap-1 text-sm text-accent">
        <span aria-hidden>←</span> All recipes
      </Link>
      {recipe.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={recipe.image_url} alt="" className="h-56 w-full rounded-xl object-cover" referrerPolicy="no-referrer" />
      )}
      <h1 className="text-2xl font-bold">{recipe.title}</h1>
      <RecipeRating recipeId={recipe.id} rating={recipe.rating ?? null} />
      {host && (
        <p className="-mt-2 text-sm text-slate">
          From <span className="font-medium text-ink">{host}</span> ·{" "}
          <a href={recipe.source_url} className="text-accent underline" target="_blank" rel="noreferrer">
            View original ↗
          </a>
        </p>
      )}
      {recipe.description && <p>{recipe.description}</p>}
      {Boolean(recipe.prep_minutes || recipe.cook_minutes) && (
        <p className="text-sm text-slate">
          {[recipe.prep_minutes && `Prep ${recipe.prep_minutes} min`, recipe.cook_minutes && `Cook ${recipe.cook_minutes} min`].filter(Boolean).join(" · ")}
        </p>
      )}
      {saved === "1" && (
        <p className="rounded-xl bg-sand px-3 py-2 text-sm" role="status">✅ Saved to your recipes. It&apos;s yours to plan, edit or shop for.</p>
      )}
      <ScaledRecipe
        // Remount after "Save recipe as N servings" so the control starts from the new count.
        key={recipe.servings}
        recipeId={recipe.id}
        recipeServings={recipe.servings}
        ingredients={ingredients.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, unit: i.unit }))}
        planned={(planned ?? []).map((p) => {
          const r = Array.isArray(p.recipes) ? p.recipes[0] : p.recipes;
          return { plan_date: p.plan_date, meal: p.meal, title: r?.title ?? p.note ?? "Meal" };
        })}
      >
        <ShareRecipe recipeId={recipe.id} title={recipe.title} initialToken={share?.token ?? null} />
      </ScaledRecipe>
      <NutritionPanel
        recipeId={recipe.id}
        servings={recipe.servings}
        ingredients={ingredients.map((i) => ({
          ...i,
          label: [formatQty(i.quantity), i.unit, i.name].filter(Boolean).join(" "),
        }))}
      />
      {recipe.instructions && (
        <section>
          <h2 className="mb-2 font-semibold">Instructions</h2>
          <p className="whitespace-pre-wrap">{recipe.instructions}</p>
        </section>
      )}

      <DeleteRecipe recipeId={recipe.id} title={recipe.title} />
    </article>
  );
}
