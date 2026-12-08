import Link from "next/link";
import { requireHousehold } from "@/lib/household";

export default async function RecipesPage() {
  const { supabase } = await requireHousehold();
  const { data: recipes } = await supabase
    .from("recipes")
    .select("id, title, tags, prep_minutes, cook_minutes")
    .order("title");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Recipes</h1>
        <Link href="/recipes/new" className="btn">+ New</Link>
      </div>
      {recipes?.length ? (
        recipes.map((r) => {
          const mins = (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0);
          return (
            <Link key={r.id} href={`/recipes/${r.id}`} className="card block">
              <div className="font-medium">{r.title}</div>
              <div className="text-sm text-stone-500">
                {mins ? `${mins} min` : ""}{mins && r.tags.length ? " · " : ""}{r.tags.join(", ")}
              </div>
            </Link>
          );
        })
      ) : (
        <p className="text-stone-500">No recipes yet. Add your first one.</p>
      )}
    </div>
  );
}
