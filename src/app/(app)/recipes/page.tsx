import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/Illustration";
import FindRecipes from "@/components/FindRecipes";

export default async function RecipesPage() {
  // The layout already guards the household; RLS scopes the data.
  const supabase = await createClient();
  const { data: recipes } = await supabase
    .from("recipes")
    .select("id, title, tags, prep_minutes, cook_minutes, image_url")
    .order("title");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Recipes</h1>
        <Link href="/recipes/new" className="btn">+ New</Link>
      </div>
      <FindRecipes />
      {recipes?.length ? (
        recipes.map((r) => {
          const mins = (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0);
          return (
            <Link key={r.id} href={`/recipes/${r.id}`} className="card flex items-center gap-3">
              {r.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.image_url} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" referrerPolicy="no-referrer" loading="lazy" />
              )}
              <div className="min-w-0">
                <div className="font-medium">{r.title}</div>
                <div className="text-sm text-slate">
                  {mins ? `${mins} min` : ""}{mins && r.tags.length ? " · " : ""}{r.tags.join(", ")}
                </div>
              </div>
            </Link>
          );
        })
      ) : (
        <EmptyState name="empty-recipes">No recipes yet. Add your first one, or find one on the web above.</EmptyState>
      )}
    </div>
  );
}
