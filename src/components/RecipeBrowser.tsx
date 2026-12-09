"use client";

import Link from "next/link";
import { useState } from "react";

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
};

type Filter = { id: string; label: string; test: (r: BrowseRecipe) => boolean };

const daysSince = (iso: string) => (Date.now() - new Date(`${iso}T12:00:00`).getTime()) / 86_400_000;

const QUICK: Filter[] = [
  { id: "quick", label: "⏱ 30 min or less", test: (r) => r.minutes > 0 && r.minutes <= 30 },
  { id: "protein", label: "💪 High protein", test: (r) => (r.macros?.protein ?? 0) >= 25 },
  { id: "light", label: "🥗 Under 500 cal", test: (r) => !!r.macros && r.macros.kcal < 500 },
  { id: "lately", label: "🕰 Not had lately", test: (r) => !r.lastPlanned || daysSince(r.lastPlanned) > 21 },
];

export default function RecipeBrowser({ recipes }: { recipes: BrowseRecipe[] }) {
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
      <input
        className="input"
        type="search"
        enterKeyHint="search"
        placeholder="Search your recipes or ingredients…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search your recipes"
      />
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

      {shown.map((r) => (
        <Link key={r.id} href={`/recipes/${r.id}`} className="card flex items-center gap-3">
          {r.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" referrerPolicy="no-referrer" loading="lazy" />
          )}
          <div className="min-w-0">
            <div className="font-medium">{r.title}</div>
            <div className="text-sm text-slate">
              {[r.minutes ? `${r.minutes} min` : "", r.tags.join(", ")].filter(Boolean).join(" · ")}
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
