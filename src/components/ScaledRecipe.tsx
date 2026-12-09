"use client";

import { useState, useTransition } from "react";
import AddToPlan, { type PlannedMeal } from "@/components/AddToPlan";
import { saveRecipeServings } from "@/app/(app)/recipes/actions";
import { formatAmount } from "@/lib/combine";

type Ingredient = { id: string; name: string; quantity: number | null; unit: string | null };

/**
 * Servings control for a recipe page: scales the ingredient list on screen, feeds "Add to meal plan",
 * and can save the new serving count permanently (rescaling the stored amounts).
 */
export default function ScaledRecipe({
  recipeId,
  recipeServings,
  ingredients,
  planned,
  children,
}: {
  recipeId: string;
  recipeServings: number;
  ingredients: Ingredient[];
  planned: PlannedMeal[];
  children?: React.ReactNode; // rendered between "Add to meal plan" and the ingredients
}) {
  const [servings, setServings] = useState(recipeServings);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const factor = servings / recipeServings;
  const scaled = servings !== recipeServings;

  return (
    <>
      <section className="card flex flex-col gap-2 !py-3" aria-label="Servings">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-medium">Servings</div>
            <div className="text-xs text-slate">
              {scaled ? (
                <>
                  Scaled from {recipeServings} ·{" "}
                  <button type="button" className="text-accent underline" onClick={() => setServings(recipeServings)}>Reset</button>
                </>
              ) : (
                "Amounts below update as you change this"
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="h-9 w-9 rounded-full border border-line text-lg disabled:opacity-40" aria-label="Fewer servings"
              disabled={servings <= 1} onClick={() => setServings((n) => Math.max(1, n - 1))}>−</button>
            <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">{servings}</span>
            <button type="button" className="h-9 w-9 rounded-full border border-line text-lg disabled:opacity-40" aria-label="More servings"
              disabled={servings >= 100} onClick={() => setServings((n) => Math.min(100, n + 1))}>+</button>
          </div>
        </div>
        {scaled && (
          <div className="flex flex-col gap-1 border-t border-line pt-2">
            <button
              type="button"
              className="btn-ghost !py-1.5 text-sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setError(null);
                  const res = await saveRecipeServings(recipeId, servings);
                  if (!res.ok) setError(res.error ?? "Couldn't save.");
                })
              }
            >
              {pending ? "Saving…" : `Save recipe as ${servings} servings`}
            </button>
            <p className="text-center text-xs text-slate">Rewrites the ingredient amounts permanently. Nutrition per serving stays the same.</p>
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          </div>
        )}
      </section>

      <AddToPlan recipeId={recipeId} recipeServings={recipeServings} initialServings={servings} planned={planned} />
      {children}

      <section>
        <h2 className="mb-2 font-semibold">
          Ingredients {scaled && <span className="text-sm font-normal text-slate">for {servings} servings</span>}
        </h2>
        <ul className="list-disc pl-5">
          {ingredients.map((i) => (
            <li key={i.id}>
              {[formatAmount({ quantity: i.quantity == null ? null : Number(i.quantity) * factor, unit: i.unit }), i.name].filter(Boolean).join(" ")}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
