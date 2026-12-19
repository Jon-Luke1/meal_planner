"use client";

import { useOptimistic, useTransition } from "react";
import { rateRecipe } from "@/app/(app)/recipes/actions";

const LABELS = ["", "Not for us", "It was OK", "Good", "Really good", "A favorite"];

/** Five tappable stars for how your household liked a recipe. Tap the current rating again to clear it. */
export default function RecipeRating({ recipeId, rating }: { recipeId: string; rating: number | null }) {
  const [shown, setShown] = useOptimistic(rating);
  const [, start] = useTransition();
  const rate = (n: number) => {
    const next = shown === n ? null : n;
    start(async () => {
      setShown(next);
      await rateRecipe(recipeId, next);
    });
  };
  return (
    <div className="-mt-1 flex items-center gap-2">
      <div role="radiogroup" aria-label="Your rating" className="flex">
        {[1, 2, 3, 4, 5].map((n) => {
          const on = (shown ?? 0) >= n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={shown === n}
              aria-label={`${n} star${n === 1 ? "" : "s"}: ${LABELS[n]}`}
              onClick={() => rate(n)}
              className={`p-0.5 text-2xl leading-none transition-transform active:scale-90 ${on ? "text-[#d29b3a]" : "text-line"}`}
            >
              ★
            </button>
          );
        })}
      </div>
      <span className="text-sm text-slate">{shown ? LABELS[shown] : "Rate it"}</span>
    </div>
  );
}
