import Link from "next/link";
import { REFERRAL_BONUS } from "@/lib/billing";
import ShareAppButton from "@/components/ShareAppButton";

/** "7 of 10 free recipes" under the Recipes heading, for households on the Free plan. */
export function RecipeCount({ count, limit }: { count: number; limit: number }) {
  const full = count >= limit;
  return (
    <p className="-mt-2 text-sm text-slate">
      {Math.min(count, limit)} of {limit} free recipes
      {/* Offer more room once they're close to the limit. */}
      {count >= limit - 2 && (
        <>
          {" · "}
          <Link href="/billing" className="font-medium text-accent underline">
            {full ? "Go Unlimited to add more" : "Go Unlimited"}
          </Link>
          {" or "}
          <Link href="/#share-app" className="font-medium text-accent underline">
            share with a friend for {REFERRAL_BONUS} more
          </Link>
        </>
      )}
    </p>
  );
}

/** Shown in place of the new-recipe form when a Free household has used all its recipe spots. */
export function RecipeLimitCard({ count, limit, code }: { count: number; limit: number; code: string | null | undefined }) {
  return (
    <section className="card flex flex-col gap-3 text-center" aria-labelledby="limit">
      <h2 id="limit" className="font-display text-lg font-semibold">Your recipe box is full</h2>
      <p className="text-sm text-slate">
        You’ve saved {count} recipes, and your Free plan holds {limit}. Go Unlimited to save as many as you like,
        or delete one you don’t cook anymore to make room. Everything you’ve saved stays put either way.
      </p>
      <Link href="/billing" className="btn w-full">Go Unlimited</Link>
      <p className="text-sm text-slate">
        Or share the app: when a friend signs up from your link, you both get {REFERRAL_BONUS} more free recipes.
      </p>
      <ShareAppButton code={code} />
      <Link href="/recipes" className="text-sm text-accent">Back to recipes</Link>
    </section>
  );
}
