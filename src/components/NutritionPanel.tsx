"use client";

import { useState, useTransition } from "react";
import { chooseFood, lookupNutrition, searchFoodsAction, setGrams } from "@/app/(app)/recipes/[id]/nutrition";
import { ingredientMacros, sumMacros, type FoodMatch, type IngredientNutrition } from "@/lib/nutrition";

export type NutritionIngredient = IngredientNutrition & {
  id: string;
  label: string; // "2 cups flour"
  name: string;
  food_name: string | null;
  fdc_id: number | null;
};

const r = (n: number) => Math.round(n);

function Stat({ label, value, unit }: { label: string; value: number; unit?: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-canvas px-2 py-3">
      <span className="text-xl font-semibold tabular-nums">
        {r(value)}
        {unit && <span className="text-sm font-normal text-slate">{unit}</span>}
      </span>
      <span className="text-xs text-slate">{label}</span>
    </div>
  );
}

export default function NutritionPanel({
  recipeId,
  servings,
  ingredients,
}: {
  recipeId: string;
  servings: number;
  ingredients: NutritionIngredient[];
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const looked = ingredients.some((i) => i.nutrition_status);
  const counted = ingredients.filter((i) => i.nutrition_status === "matched");
  const attention = ingredients.filter((i) => i.nutrition_status === "unmatched" || i.nutrition_status === "no_amount");
  const total = sumMacros(ingredients.map(ingredientMacros));
  const per = servings > 0 ? servings : 1;
  const perServing = { kcal: total.kcal / per, protein: total.protein / per, carbs: total.carbs / per, fat: total.fat / per };

  function lookup() {
    setError(null);
    start(async () => {
      const res = await lookupNutrition(recipeId);
      if (!res.ok) setError(res.error);
    });
  }

  if (!ingredients.length) return null;

  if (!looked) {
    return (
      <section className="card flex flex-col gap-2" aria-labelledby="nutrition">
        <h2 id="nutrition" className="font-semibold">Nutrition</h2>
        <p className="text-sm text-slate">Estimate calories, protein, carbs and fat from the USDA food database.</p>
        <button className="btn" onClick={lookup} disabled={pending}>
          {pending ? "Looking up ingredients…" : "Look up nutrition"}
        </button>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </section>
    );
  }

  return (
    <section className="card flex flex-col gap-3" aria-labelledby="nutrition">
      <div className="flex items-baseline justify-between">
        <h2 id="nutrition" className="font-semibold">Nutrition <span className="font-normal text-slate">per serving</span></h2>
        <button className="text-sm text-accent" onClick={lookup} disabled={pending}>
          {pending ? "Updating…" : "Refresh"}
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <Stat label="Calories" value={perServing.kcal} />
        <Stat label="Protein" value={perServing.protein} unit="g" />
        <Stat label="Carbs" value={perServing.carbs} unit="g" />
        <Stat label="Fat" value={perServing.fat} unit="g" />
      </div>
      <p className="text-sm text-slate">
        Whole recipe: {r(total.kcal)} cal · serves {per}. Based on {counted.length} of {ingredients.length} ingredients.
        {attention.length > 0 && (
          <span className="text-danger"> {attention.length} need{attention.length === 1 ? "s" : ""} a fix below.</span>
        )}
      </p>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}

      <details open={attention.length > 0} className="group">
        <summary className="cursor-pointer text-sm font-medium text-accent">Ingredient breakdown</summary>
        <ul className="mt-2 flex flex-col divide-y divide-line">
          {ingredients.map((i) => (
            <IngredientRow
              key={i.id}
              ing={i}
              open={editing === i.id}
              onToggle={() => setEditing(editing === i.id ? null : i.id)}
            />
          ))}
        </ul>
      </details>
      <p className="text-xs text-slate">Estimates from USDA FoodData Central. Tap an ingredient to adjust its match or amount.</p>
    </section>
  );
}

function IngredientRow({ ing, open, onToggle }: { ing: NutritionIngredient; open: boolean; onToggle: () => void }) {
  const m = ingredientMacros(ing);
  const badge =
    ing.nutrition_status === "unmatched" ? "No match" :
    ing.nutrition_status === "no_amount" ? "Needs grams" :
    ing.nutrition_status === "skipped" ? "Not counted" : null;

  return (
    <li className="py-2">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="block">{ing.label}</span>
          <span className="block truncate text-xs text-slate">
            {ing.food_name ? `${ing.grams != null ? `${r(Number(ing.grams))} g · ` : ""}${ing.food_name}` : "—"}
          </span>
        </span>
        <span className="shrink-0 text-sm tabular-nums">
          {badge ? (
            <span className={badge === "Not counted" ? "text-slate" : "text-danger"}>{badge}</span>
          ) : m ? `${r(m.kcal)} cal` : ""}
        </span>
      </button>
      {open && <FixIngredient ing={ing} onDone={onToggle} />}
    </li>
  );
}

function FixIngredient({ ing, onDone }: { ing: NutritionIngredient; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [grams, setGramsInput] = useState(ing.grams != null ? String(Number(ing.grams)) : "");
  const [query, setQuery] = useState(ing.name);
  const [foods, setFoods] = useState<FoodMatch[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string } | { ok: true }>, close = true) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError("error" in res && res.error ? res.error : "Something went wrong.");
      else if (close) onDone();
    });
  }

  return (
    <div className="mt-2 flex flex-col gap-3 rounded-xl bg-canvas p-3">
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const g = grams.trim() === "" ? null : Number(grams);
          run(() => setGrams(ing.id, g));
        }}
      >
        <label className="flex flex-1 flex-col gap-1 text-sm">
          Amount in grams
          <input className="input" type="number" inputMode="decimal" min={0} step="any" value={grams}
            onChange={(e) => setGramsInput(e.target.value)} placeholder="e.g. 400" />
        </label>
        <button className="btn" disabled={pending || !ing.fdc_id} title={ing.fdc_id ? undefined : "Pick a food first"}>Save</button>
      </form>
      <p className="-mt-2 text-xs text-slate">Leave blank to not count this ingredient.</p>

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const res = await searchFoodsAction(query);
            if (res.ok) setFoods(res.foods);
            else setError(res.error);
          });
        }}
      >
        <label className="text-sm" htmlFor={`q-${ing.id}`}>Pick a different food</label>
        <div className="flex gap-2">
          <input id={`q-${ing.id}`} className="input" type="search" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className="btn-ghost" disabled={pending || !query.trim()}>Search</button>
        </div>
      </form>
      {foods && (
        foods.length ? (
          <ul className="flex flex-col gap-1">
            {foods.map((f) => (
              <li key={f.fdcId}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => chooseFood(ing.id, f.fdcId))}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${f.fdcId === ing.fdc_id ? "border-accent bg-surface" : "border-line bg-surface"}`}
                >
                  <span className="block">{f.description}</span>
                  <span className="text-xs text-slate">
                    per 100 g: {r(f.per100g.kcal)} cal · {r(f.per100g.protein)}g protein · {r(f.per100g.carbs)}g carbs · {r(f.per100g.fat)}g fat
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate">No foods found. Try a simpler name, like “chicken thigh”.</p>
      )}
      {pending && <p className="text-sm text-slate">Working…</p>}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
    </div>
  );
}
