import Link from "next/link";
import { FREE_RECIPE_LIMIT } from "@/lib/billing";

/** "7 of 10 free recipes" under the Recipes heading, for households on the Free plan. */
export function RecipeCount({ count }: { count: number }) {
  const full = count >= FREE_RECIPE_LIMIT;
  return (
    <p className="-mt-2 text-sm text-slate">
      {Math.min(count, FREE_RECIPE_LIMIT)} of {FREE_RECIPE_LIMIT} free recipes
      {/* Offer the upgrade once they're close to the limit. */}
      {count >= FREE_RECIPE_LIMIT - 2 && (
        <>
          {" · "}
          <Link href="/billing" className="font-medium text-accent underline">
            {full ? "Go Unlimited to add more" : "Go Unlimited"}
          </Link>
        </>
      )}
    </p>
  );
}

/** Shown in place of the new-recipe form when a Free household has used all its recipe spots. */
export function RecipeLimitCard({ count }: { count: number }) {
  return (
    <section className="card flex flex-col gap-3 text-center" aria-labelledby="limit">
      <h2 id="limit" className="font-display text-lg font-semibold">Your recipe box is full</h2>
      <p className="text-sm text-slate">
        You’ve saved {count} recipes, and the Free plan holds {FREE_RECIPE_LIMIT}. Go Unlimited to save as many as
        you like, or delete one you don’t cook anymore to make room. Everything you’ve saved stays put either way.
      </p>
      <Link href="/billing" className="btn w-full">Go Unlimited</Link>
      <Link href="/recipes" className="btn-ghost w-full">Back to recipes</Link>
    </section>
  );
}
