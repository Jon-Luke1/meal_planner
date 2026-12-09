"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { autoPickMeals, undoAutoPick } from "@/app/(app)/plan/actions";
import MacroPie from "@/components/MacroPie";
import { DEFAULT_SPLIT, isValidSplit, matchesSplit, MACRO_TOLERANCE, type MacroSplit } from "@/lib/macros";

const TARGETS_KEY = "macro_targets";

type Day = { iso: string; label: string };

export default function AutoPick({
  days,
  today,
  existing,
  tags,
  recipeCount,
  recipeMacros,
}: {
  days: Day[];
  today: string;
  /** date -> meals already planned that day */
  existing: Record<string, string[]>;
  tags: string[];
  recipeCount: number;
  /** Each recipe's tags and calorie split (null when it has no nutrition yet). */
  recipeMacros: { tags: string[]; shares: MacroSplit | null }[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [meal, setMeal] = useState("dinner");
  const [tag, setTag] = useState("");
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(days.filter((d) => d.iso >= today && !existing[d.iso]?.includes("dinner")).map((d) => d.iso)),
  );
  const [useMacros, setUseMacros] = useState(false);
  const [targets, setTargets] = useState<MacroSplit>(DEFAULT_SPLIT);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ text: string; ids: string[] } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const [pieKey, setPieKey] = useState(0);
  // Remember the last targets on this device; read them back each time the dialog opens.
  function openDialog() {
    setError(null);
    try {
      const saved = JSON.parse(localStorage.getItem(TARGETS_KEY) ?? "null");
      if (isValidSplit(saved)) setTargets(saved);
    } catch {
      /* ignore */
    }
    setPieKey((k) => k + 1); // restart the pie from the loaded targets
    setOpen(true);
  }
  function changeTargets(t: MacroSplit) {
    setTargets(t);
    localStorage.setItem(TARGETS_KEY, JSON.stringify(t));
  }

  const inPool = recipeMacros.filter((r) => !tag || r.tags.includes(tag));
  const withNutrition = inPool.filter((r) => r.shares).length;
  const matching = inPool.filter((r) => matchesSplit(r.shares, targets)).length;

  const taken = (iso: string) => !!existing[iso]?.includes(meal);
  const chosen = days.filter((d) => selected.has(d.iso) && !taken(d.iso));

  const toggle = (iso: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(iso)) n.delete(iso);
      else n.add(iso);
      return n;
    });

  function run() {
    setError(null);
    startTransition(async () => {
      const res = await autoPickMeals({
        days: chosen.map((d) => d.iso),
        meal,
        tag: tag || null,
        macros: useMacros ? targets : null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      setStatus({
        text: res.added.length
          ? `Added ${res.added.length} ${meal}${res.added.length === 1 ? "" : "s"}.`
          : "Nothing to add: those days already have a meal.",
        ids: res.added.map((a) => a.id),
      });
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="btn-ghost w-full" onClick={openDialog}>
        🎲 Auto-pick meals
      </button>

      {status && (
        <p className="flex items-center justify-center gap-3 text-sm text-slate" role="status">
          <span>{status.text}</span>
          {status.ids.length > 0 && (
            <button
              type="button"
              className="font-medium text-accent underline"
              onClick={() =>
                startTransition(async () => {
                  await undoAutoPick(status.ids);
                  setStatus({ text: "Undone.", ids: [] });
                })
              }
            >
              Undo
            </button>
          )}
        </p>
      )}

      <dialog
        ref={dialog}
        onCancel={(e) => { e.preventDefault(); setOpen(false); }}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        className="m-auto max-h-[92dvh] w-[min(92vw,26rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40"
      >
        <h2 className="text-lg font-semibold">Auto-pick meals</h2>

        {recipeCount === 0 ? (
          <>
            <p className="mt-2 text-sm text-slate">You need some recipes first.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Close</button>
              <Link href="/recipes/new" className="btn">Add a recipe</Link>
            </div>
          </>
        ) : (
          <>
            <fieldset className="mt-3">
              <legend className="mb-1 flex w-full items-center justify-between text-sm font-medium">
                <span>Which days?</span>
                <span className="font-normal">
                  <button type="button" className="text-accent underline" onClick={() => setSelected(new Set(days.map((d) => d.iso)))}>All</button>
                  {" · "}
                  <button type="button" className="text-accent underline" onClick={() => setSelected(new Set())}>None</button>
                </span>
              </legend>
              <div className="flex flex-col gap-1">
                {days.map((d) => {
                  const isTaken = taken(d.iso);
                  return (
                    <label key={d.iso} className={`flex items-center gap-3 rounded-lg px-2 py-1.5 ${isTaken ? "opacity-50" : "active:bg-line/50"}`}>
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-accent"
                        checked={selected.has(d.iso) && !isTaken}
                        disabled={isTaken}
                        onChange={() => toggle(d.iso)}
                      />
                      <span className="flex-1">{d.label}</span>
                      {isTaken && <span className="text-xs text-slate">already has {meal}</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-sm font-medium">
                Meal
                <select className="input font-normal" value={meal} onChange={(e) => setMeal(e.target.value)}>
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                From recipes
                <select className="input font-normal" value={tag} onChange={(e) => setTag(e.target.value)}>
                  <option value="">All recipes</option>
                  {tags.map((t) => <option key={t} value={t}>Tagged “{t}”</option>)}
                </select>
              </label>
            </div>

            <div className="mt-3 flex flex-col gap-2 rounded-xl border border-line p-3">
              <label className="flex items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-accent"
                  checked={useMacros}
                  onChange={(e) => setUseMacros(e.target.checked)}
                />
                Match macro targets
              </label>
              {useMacros && (
                <>
                  <p className="text-xs text-slate">
                    Drag the dots to set each macro’s share of calories. Recipes within ±{MACRO_TOLERANCE}% of every
                    target can be picked.
                  </p>
                  <MacroPie key={pieKey} value={targets} onChange={changeTargets} />
                  <p className={`text-sm ${matching ? "text-slate" : "text-danger"}`} role="status">
                    {matching} of {withNutrition} recipe{withNutrition === 1 ? "" : "s"} with nutrition info{" "}
                    {matching === 1 ? "matches" : "match"}.
                    {withNutrition < inPool.length && ` ${inPool.length - withNutrition} without nutrition info can’t be picked.`}
                  </p>
                </>
              )}
            </div>

            <p className="mt-3 text-xs text-slate">
              Picks at random, favoring recipes you haven’t planned recently. Days that already have a {meal} are left alone.
            </p>
            {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button type="button" className="btn" disabled={pending || chosen.length === 0 || (useMacros && matching === 0)} onClick={run}>
                {pending ? "Picking…" : `Pick ${chosen.length} ${chosen.length === 1 ? "meal" : "meals"}`}
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
