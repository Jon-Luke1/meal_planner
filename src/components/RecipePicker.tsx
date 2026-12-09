"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

export type PickerRecipe = {
  id: string;
  title: string;
  imageUrl: string | null;
  minutes: number;
  tags: string[];
  macroText: string | null;
};

/**
 * Stands in for a recipe <select> inside a form: opens a sheet of recipe cards (photo, time,
 * macros) with search, and submits the form as soon as one is chosen.
 */
export default function RecipePicker({ recipes, dayLabel }: { recipes: PickerRecipe[]; dayLabel: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [meal, setMeal] = useState("dinner");
  const { pending } = useFormStatus();

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  function show() {
    // Title the sheet with the meal chosen next to the button ("Add a dinner on Tue 9 Dec").
    const select = input.current?.form?.elements.namedItem("meal") as HTMLSelectElement | null;
    setMeal(select?.value ?? "dinner");
    setQuery("");
    setOpen(true);
  }

  function pick(id: string) {
    if (!input.current) return;
    input.current.value = id;
    setOpen(false);
    input.current.form?.requestSubmit();
  }

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = recipes.filter((r) => {
    const hay = [r.title, ...r.tags].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });

  return (
    <>
      <input ref={input} type="hidden" name="recipe_id" defaultValue="" />
      <button type="button" className="input min-w-0 flex-1 text-left text-slate" onClick={show} disabled={pending}>
        {pending ? "Adding…" : "Pick a recipe…"}
      </button>

      <dialog
        ref={dialog}
        onCancel={(e) => { e.preventDefault(); setOpen(false); }}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        className="m-auto flex max-h-[88dvh] w-[min(94vw,30rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/40 [&:not([open])]:hidden"
      >
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Add a {meal} on {dayLabel}</h2>
            <button type="button" className="px-2 text-xl text-taupe" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </div>
          <input
            className="input"
            type="search"
            placeholder="Search your recipes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search your recipes"
          />
        </div>
        <ul className="flex flex-col gap-2 overflow-y-auto p-4">
          {shown.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => pick(r.id)}
                className="card flex w-full items-center gap-3 !p-3 text-left active:bg-line/40"
              >
                {r.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" referrerPolicy="no-referrer" loading="lazy" />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-sand text-2xl" aria-hidden>🍽️</span>
                )}
                <span className="min-w-0">
                  <span className="block font-medium">{r.title}</span>
                  <span className="block text-sm text-slate">
                    {[r.minutes ? `${r.minutes} min` : "", r.tags.join(", ")].filter(Boolean).join(" · ")}
                  </span>
                  {r.macroText && <span className="block text-xs text-slate/80">{r.macroText}</span>}
                </span>
              </button>
            </li>
          ))}
          {!shown.length && (
            <li className="py-6 text-center text-slate">{recipes.length ? "No recipes match." : "No recipes yet."}</li>
          )}
        </ul>
      </dialog>
    </>
  );
}
