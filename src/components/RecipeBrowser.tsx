"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveRecipeView } from "@/app/(app)/recipes/actions";

export type BrowseRecipe = {
  id: string;
  title: string;
  tags: string[];
  minutes: number;
  imageUrl: string | null;
  macros: { kcal: number; protein: number; carbs: number; fat: number } | null;
  macroText: string | null;
  ingredients: string[];
  lastPlanned: string | null; // YYYY-MM-DD
  /** The household's 1–5 star rating, if any. */
  rating?: number | null;
};

type Filter = { id: string; label: string; test: (r: BrowseRecipe) => boolean };

const daysSince = (iso: string) => (Date.now() - new Date(`${iso}T12:00:00`).getTime()) / 86_400_000;

const QUICK: Filter[] = [
  { id: "quick", label: "⏱ 30 min or less", test: (r) => r.minutes > 0 && r.minutes <= 30 },
  { id: "protein", label: "💪 High protein", test: (r) => (r.macros?.protein ?? 0) >= 25 },
  { id: "light", label: "🥗 Under 500 cal", test: (r) => !!r.macros && r.macros.kcal < 500 },
  { id: "lately", label: "🕰 Not had lately", test: (r) => !r.lastPlanned || daysSince(r.lastPlanned) > 21 },
];

export type RecipeView = "list" | "grid";

export default function RecipeBrowser({ recipes, initialView = "list" }: { recipes: BrowseRecipe[]; initialView?: RecipeView }) {
  const [view, setViewState] = useState<RecipeView>(initialView);
  const [, startSaving] = useTransition();
  // Saved to a cookie and the account, so it's the same next time (and on other devices).
  const setView = (v: RecipeView) => {
    setViewState(v);
    startSaving(() => saveRecipeView(v));
  };
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string[]>([]);

  // Tags, most used first.
  const tagCounts = new Map<string, number>();
  recipes.forEach((r) => r.tags.forEach((t) => tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)));
  const tagFilters: Filter[] = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([t]) => ({ id: `tag:${t}`, label: t, test: (r) => r.tags.includes(t) }));
  // Only offer quick filters that would match something.
  const filters = [...QUICK.filter((f) => recipes.some(f.test)), ...tagFilters];

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = recipes.filter((r) => {
    const hay = [r.title, ...r.tags, ...r.ingredients].join(" ").toLowerCase();
    return (
      words.every((w) => hay.includes(w)) &&
      active.every((id) => filters.find((f) => f.id === id)?.test(r) ?? true)
    );
  });
  const filtering = words.length > 0 || active.length > 0;
  const toggle = (id: string) => setActive((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input
          className="input"
          type="search"
          enterKeyHint="search"
          placeholder="Search your recipes or ingredients…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search your recipes"
        />
        <div className="flex shrink-0 rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="View">
          {(["list", "grid"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              aria-label={v === "list" ? "List view" : "Photo grid view"}
              onClick={() => setView(v)}
              className={`flex w-10 items-center justify-center rounded-lg ${view === v ? "bg-accent text-surface" : "text-slate"}`}
            >
              {v === "list" ? <ListIcon /> : <GridIcon />}
            </button>
          ))}
        </div>
      </div>
      {filters.length > 0 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label="Filters">
          {filters.map((f) => {
            const on = active.includes(f.id);
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(f.id)}
                className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-sm ${f.id.startsWith("tag:") ? "capitalize" : ""} ${on ? "border-accent bg-accent text-surface" : "border-line bg-surface text-slate"}`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      )}
      {filtering && (
        <div className="flex items-center justify-between text-sm text-slate">
          <span>Showing {shown.length} of {recipes.length}</span>
          <button type="button" className="text-accent" onClick={() => { setQuery(""); setActive([]); }}>Clear</button>
        </div>
      )}

      {view === "grid" ? (
        <div className="grid grid-cols-2 gap-3">
          {shown.map((r) => <PhotoCard key={r.id} r={r} />)}
        </div>
      ) : shown.map((r) => (
        <Link key={r.id} href={`/recipes/${r.id}`} className="card flex items-center gap-3">
          {r.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" referrerPolicy="no-referrer" loading="lazy" />
          )}
          <div className="min-w-0">
            <div className="font-medium">{r.title}</div>
            <div className="text-sm text-slate">
              {[r.rating ? `★ ${r.rating}` : "", r.minutes ? `${r.minutes} min` : "", r.tags.join(", ")].filter(Boolean).join(" · ")}
            </div>
            {r.macroText && (
              <div className="text-xs text-slate/80" aria-label={`Per serving: ${r.macroText}`}>{r.macroText}</div>
            )}
          </div>
        </Link>
      ))}
      {filtering && !shown.length && <p className="py-4 text-center text-slate">No recipes match. Try fewer filters.</p>}
    </div>
  );
}

/** Big photo with the name, time and macros laid over a dark fade at the bottom. */
function PhotoCard({ r }: { r: BrowseRecipe }) {
  const m = r.macros;
  return (
    <Link
      href={`/recipes/${r.id}`}
      className="relative block aspect-[3/4] overflow-hidden rounded-2xl bg-sand shadow-sm"
      aria-label={[r.title, r.rating ? `rated ${r.rating} of 5` : "", r.minutes ? `${r.minutes} minutes` : "", r.macroText ? `per serving ${r.macroText}` : ""].filter(Boolean).join(", ")}
    >
      {r.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={r.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" referrerPolicy="no-referrer" loading="lazy" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center pb-16 text-5xl opacity-60" aria-hidden>🍽️</span>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3 pb-3 pt-12 text-white" aria-hidden>
        <div className="font-display text-base font-semibold leading-tight line-clamp-2 [text-shadow:0_1px_2px_rgb(0_0_0/0.5)]">{r.title}</div>
        {(r.minutes > 0 || !!r.rating) && (
          <div className="mt-1 text-xs text-white/90">
            {[r.minutes > 0 && `⏱ ${r.minutes} min`, r.rating && `★ ${r.rating}`].filter(Boolean).join(" · ")}
          </div>
        )}
        {m && (
          <div className="mt-0.5 text-[11px] leading-snug text-white/85">
            {Math.round(m.kcal)} cal · {Math.round(m.protein)}g protein
            <br />
            {Math.round(m.carbs)}g carbs · {Math.round(m.fat)}g fat
          </div>
        )}
      </div>
    </Link>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
      <rect x="2" y="3.5" width="16" height="3" rx="1" /><rect x="2" y="8.5" width="16" height="3" rx="1" /><rect x="2" y="13.5" width="16" height="3" rx="1" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
      <rect x="2" y="2" width="7" height="7" rx="1.5" /><rect x="11" y="2" width="7" height="7" rx="1.5" /><rect x="2" y="11" width="7" height="7" rx="1.5" /><rect x="11" y="11" width="7" height="7" rx="1.5" />
    </svg>
  );
}
