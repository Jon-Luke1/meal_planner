import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatQty } from "@/lib/ingredients";
import { sourceHost } from "@/lib/links";
import { isShareToken, type SharedRecipe } from "@/lib/share";
import Wordmark, { SiteUrl } from "@/components/Wordmark";
import { FREE_RECIPE_LIMIT } from "@/lib/billing";

const loadShared = cache(async (token: string): Promise<SharedRecipe | null> => {
  if (!isShareToken(token)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_shared_recipe", { share_token: token });
  return (data as SharedRecipe | null) ?? null;
});

// Link previews in Messages/WhatsApp show the recipe's title and photo.
export async function generateMetadata({ params }: PageProps<"/r/[token]">): Promise<Metadata> {
  const recipe = await loadShared((await params).token);
  if (!recipe) return { title: "Recipe not found · Get Groceries Get Cooking" };
  return {
    title: `${recipe.title} · Get Groceries Get Cooking`,
    description: recipe.description ?? "A recipe shared from Get Groceries Get Cooking.",
    openGraph: { title: recipe.title, description: recipe.description ?? undefined, images: recipe.image_url ? [recipe.image_url] : undefined },
  };
}

export default async function SharedRecipePage({ params, searchParams }: PageProps<"/r/[token]">) {
  const [{ token }, { full }] = await Promise.all([params, searchParams]);
  const recipe = await loadShared(token);
  if (!recipe) notFound();

  // People with an account get their own copy, just as if they'd added it themselves, unless
  // saving just failed because their Free plan is full (then show the recipe and say why).
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const signedIn = !!claims?.claims.sub;
  if (signedIn && full !== "1") redirect(`/r/${token}/save`);

  const mins = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);
  const host = recipe.source_url ? sourceHost(recipe.source_url) : null;
  const steps = recipe.instructions?.split(/\n+/).filter(Boolean) ?? [];

  const cta = signedIn ? (
    <section className="card flex flex-col gap-3 text-center" role="status">
      <h2 className="font-display text-xl font-semibold">Your recipe box is full</h2>
      <p className="text-slate">
        The Free plan holds {FREE_RECIPE_LIMIT} recipes. Go Unlimited to save this one, or delete a recipe you
        don’t cook anymore and open this link again.
      </p>
      <Link href="/billing" className="btn !py-3 text-lg">Go Unlimited</Link>
      <Link href="/recipes" className="text-sm text-accent">Back to my recipes</Link>
    </section>
  ) : (
    <section className="card flex flex-col gap-3 text-center">
      <h2 className="font-display text-xl font-semibold">Save this recipe to your kitchen</h2>
      <p className="text-slate">
        Plan it into your week, see its nutrition, and turn it into a grocery list. Free to use, no card needed.
      </p>
      <Link href={`/login?share=${token}&new=1`} className="btn !py-3 text-lg">Create a free account</Link>
      <Link href={`/login?share=${token}`} className="text-sm text-accent">I already have an account</Link>
    </section>
  );

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-5 py-8">
      <SiteUrl className="-mb-2" />
      <Link href="/" aria-label="Get Groceries Get Cooking home" className="self-center"><Wordmark /></Link>
      <p className="-mt-2 text-center text-sm text-slate">Someone shared a recipe with you</p>

      <article className="flex flex-col gap-4">
        {recipe.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={recipe.image_url} alt="" className="h-56 w-full rounded-xl object-cover" referrerPolicy="no-referrer" />
        )}
        <h1 className="text-3xl font-bold">{recipe.title}</h1>
        {host && <p className="-mt-2 text-sm text-slate">From {host}</p>}
        {recipe.description && <p>{recipe.description}</p>}
        <p className="text-sm text-slate">
          Serves {recipe.servings}
          {mins ? ` · ${mins} min` : ""}
        </p>

        {cta}

        {recipe.ingredients.length > 0 && (
          <section>
            <h2 className="mb-2 font-semibold">Ingredients</h2>
            <ul className="list-disc pl-5">
              {recipe.ingredients.map((i, n) => (
                <li key={n}>{[formatQty(i.quantity), i.unit, i.name].filter(Boolean).join(" ")}</li>
              ))}
            </ul>
          </section>
        )}
        {steps.length > 0 && (
          <section>
            <h2 className="mb-2 font-semibold">Instructions</h2>
            <div className="flex flex-col gap-2 whitespace-pre-wrap">{steps.map((s, n) => <p key={n}>{s}</p>)}</div>
          </section>
        )}
      </article>

      {cta}
    </main>
  );
}
