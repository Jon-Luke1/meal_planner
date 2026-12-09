"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addRecipeToPlan } from "@/app/(app)/plan/actions";

export type PlannedMeal = { plan_date: string; meal: string; title: string };

const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;

/** Local (not UTC) calendar days starting today, as YYYY-MM-DD. */
function nextDays(n: number): string[] {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
}

/** 1.5 → "1.5", 2 → "2", 0.6667 → "0.67" */
const fmtScale = (n: number) => String(Math.round(n * 100) / 100);

const label = (iso: string, i: number) =>
  i === 0 ? "Today" : i === 1 ? "Tomorrow"
  : new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

export default function AddToPlan({
  recipeId,
  planned,
  recipeServings,
  initialServings = recipeServings,
}: {
  recipeId: string;
  planned: PlannedMeal[];
  recipeServings: number;
  /** Servings chosen on the recipe page; the picker starts from this. */
  initialServings?: number;
}) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [meal, setMeal] = useState<(typeof MEALS)[number]>("dinner");
  const [servings, setServings] = useState(recipeServings);
  const [result, setResult] = useState<{ ok: boolean; text: string; week?: string } | null>(null);
  const [pending, start] = useTransition();

  const toggle = (d: string) => setPicked((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d].sort()));

  if (!open) {
    return (
      <div className="flex flex-col gap-1">
        <button
          type="button"
          className="btn"
          onClick={() => {
            setDays(nextDays(14)); // computed on tap, so it's the phone's own date
            setPicked([]);
            setServings(initialServings);
            setResult(null);
            setOpen(true);
          }}
        >
          📅 Add to meal plan
        </button>
        {result?.ok && (
          <p className="text-sm text-accent" role="status">
            {result.text} <Link href={`/plan?week=${result.week}`} className="underline">View plan</Link>
          </p>
        )}
      </div>
    );
  }

  return (
    <section className="card flex flex-col gap-3" aria-labelledby="add-to-plan">
      <div className="flex items-center justify-between">
        <h2 id="add-to-plan" className="font-semibold">Add to meal plan</h2>
        <button type="button" className="text-sm text-slate" onClick={() => setOpen(false)}>Cancel</button>
      </div>

      <div className="flex rounded-full border border-line p-0.5 text-sm" role="group" aria-label="Meal">
        {MEALS.map((m) => (
          <button key={m} type="button" aria-pressed={meal === m} onClick={() => setMeal(m)}
            className={`flex-1 rounded-full px-2 py-1 capitalize ${meal === m ? "bg-accent text-surface" : "text-slate"}`}>
            {m}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium">Servings</div>
          <div className="text-xs text-slate">
            {servings === recipeServings ? `Recipe makes ${recipeServings}` : `Grocery amounts × ${fmtScale(servings / recipeServings)}`}
          </div>
        </div>
        <div className="flex items-center gap-2" role="group" aria-label="Servings">
          <button type="button" className="h-9 w-9 rounded-full border border-line text-lg" aria-label="Fewer servings"
            onClick={() => setServings((n) => Math.max(1, n - 1))}>−</button>
          <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">{servings}</span>
          <button type="button" className="h-9 w-9 rounded-full border border-line text-lg" aria-label="More servings"
            onClick={() => setServings((n) => Math.min(100, n + 1))}>+</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Days">
        {days.map((d, i) => {
          const on = picked.includes(d);
          const taken = planned.filter((p) => p.plan_date === d && p.meal === meal);
          return (
            <button key={d} type="button" aria-pressed={on} onClick={() => toggle(d)}
              className={`rounded-xl border px-3 py-2 text-left text-sm ${on ? "border-accent bg-accent text-surface" : "border-line bg-surface"}`}>
              <span className="block font-medium">{label(d, i)}</span>
              <span className={`block truncate text-xs ${on ? "text-surface/80" : "text-slate"}`}>
                {taken.length ? taken.map((t) => t.title).join(", ") : `No ${meal} yet`}
              </span>
            </button>
          );
        })}
      </div>

      {result && !result.ok && <p className="text-sm text-danger" role="alert">{result.text}</p>}
      <button
        type="button"
        className="btn"
        disabled={pending || !picked.length}
        onClick={() =>
          start(async () => {
            const res = await addRecipeToPlan(recipeId, picked, meal, servings);
            if (!res.ok) return setResult({ ok: false, text: res.error });
            const first = picked[0];
            const names = picked.map((d) => label(d, days.indexOf(d))).join(", ");
            setResult({ ok: true, text: `Added ${servings} servings for ${meal} on ${names}.`, week: first });
            setOpen(false);
          })
        }
      >
        {pending ? "Adding…" : picked.length ? `Add to ${picked.length} day${picked.length === 1 ? "" : "s"}` : "Pick a day"}
      </button>
    </section>
  );
}
