"use client";

import { useOptimistic, useState, useTransition } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import SwipeRow from "@/components/SwipeRow";
import { timeAgo } from "@/lib/dates";
import { CATEGORIES, COMMON_ITEMS, TYPICAL_ITEMS, capitalize, categorize, normalizeName, searchItems } from "@/lib/grocery";
import { formatQty, parseIngredientLine } from "@/lib/ingredients";
import { isStaple } from "@/lib/combine";
import { groceryLines as toLines, type Line } from "@/lib/grocery-lines";
import {
  addGroceryItem,
  clearAllGroceries,
  clearChecked,
  forgetHistoryItems,
  removeGroceryItem,
  restoreGroceryItems,
  restoreHistoryItems,
  setGroceryNote,
  toggleGroceryItem,
} from "@/app/(app)/groceries/actions";
import GroceryItemSheet from "@/components/GroceryItemSheet";
import { useUndo } from "@/components/Undo";

const QUICK_PAGE = 10;
// Items the app suggests on its own; only the household's own extras can be removed.
const BUILT_IN = new Set([...COMMON_ITEMS, ...TYPICAL_ITEMS].map(normalizeName));

export type GroceryItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  checked: boolean;
  note?: string | null;
  recipes?: string[];
};

export type HistoryEntry = {
  name: string;
  timesAdded: number;
  lastPurchased: string | null;
};

type Action =
  | { type: "toggle"; ids: string[]; checked: boolean }
  | { type: "remove"; ids: string[] }
  | { type: "note"; ids: string[]; note: string | null }
  | { type: "add"; item: GroceryItem }
  | { type: "clearChecked" }
  | { type: "clearAll" };

function reducer(items: GroceryItem[], a: Action): GroceryItem[] {
  switch (a.type) {
    case "toggle": return items.map((i) => (a.ids.includes(i.id) ? { ...i, checked: a.checked } : i));
    case "remove": return items.filter((i) => !a.ids.includes(i.id));
    case "note": return items.map((i) => (a.ids.includes(i.id) ? { ...i, note: a.note } : i));
    case "add": return [...items, a.item];
    case "clearChecked": return items.filter((i) => !i.checked);
    case "clearAll": return [];
  }
}

export default function GroceryList({
  items,
  history,
}: {
  items: GroceryItem[];
  history: HistoryEntry[];
}) {
  const [optimistic, apply] = useOptimistic(items, reducer);
  const [, startTransition] = useTransition();
  const offerUndo = useUndo();
  const [text, setText] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  // Quick add shows this many chips; "More" adds another page.
  const [chipLimit, setChipLimit] = useState(QUICK_PAGE);
  // History items removed from Quick add, hidden right away while the server catches up.
  const [forgotten, setForgotten] = useState<Set<string>>(() => new Set());
  // The line whose note sheet is open (tapping a line opens it; the box on the left checks it off).
  const [editing, setEditing] = useState<string | null>(null);

  // Every change updates the screen immediately; the server catches up in the background.
  const run = (a: Action, send: () => Promise<void>) =>
    startTransition(async () => {
      apply(a);
      await send();
    });

  const add = (raw: string) => {
    const parsed = parseIngredientLine(raw);
    if (!parsed) return;
    const item: GroceryItem = { id: `tmp-${crypto.randomUUID()}`, checked: false, ...parsed };
    run({ type: "add", item }, () => addGroceryItem(raw));
  };

  const openLines = toLines(optimistic.filter((i) => !i.checked));
  const done = toLines(optimistic.filter((i) => i.checked));
  // Salt, pepper, oil and the like: most kitchens have them, so they sit apart to check before buying.
  const staples = openLines.filter((l) => isStaple(l.name)).sort((a, b) => a.name.localeCompare(b.name));
  const toBuy = openLines.filter((l) => !isStaple(l.name));

  const groups = CATEGORIES.map((category) => ({
    category,
    rows: toBuy
      .map((i) => ({ i, c: categorize(i.name) }))
      .filter((x) => x.c.category === category)
      .sort((a, b) => a.i.name.localeCompare(b.i.name)),
  })).filter((g) => g.rows.length);

  const onList = new Set(optimistic.map((i) => normalizeName(i.name)));

  // Quick-add chips: the household's own items (most added first), then common staples, then
  // the wider list of typical items. Items only in the household's history (typos, odd recipe
  // lines) can be removed with ×.
  const historyNames = new Map<string, string[]>();
  for (const h of history) {
    const key = normalizeName(h.name);
    historyNames.set(key, [...(historyNames.get(key) ?? []), h.name]);
  }
  const chipPool = [...new Set([...history.map((h) => h.name), ...COMMON_ITEMS, ...TYPICAL_ITEMS].map(normalizeName))]
    .filter((s) => !onList.has(s) && !forgotten.has(s));
  const chips = chipPool.slice(0, chipLimit);
  const removable = (s: string) => historyNames.has(s) && !BUILT_IN.has(s);
  const forget = (s: string) => {
    setForgotten((prev) => new Set(prev).add(s));
    const removed = forgetHistoryItems(historyNames.get(s) ?? [s]);
    offerUndo(`Removed ${capitalize(s)} from Quick add`, async () => {
      await restoreHistoryItems(await removed);
      setForgotten((prev) => {
        const next = new Set(prev);
        next.delete(s);
        return next;
      });
    });
    startTransition(async () => { await removed; });
  };

  const lastPurchased = new Map(
    history.filter((h) => h.lastPurchased).map((h) => [normalizeName(h.name), h.lastPurchased as string]),
  );

  // Live search: typed text (minus any quantity/unit) matched against past items, then typical ones.
  const typed = parseIngredientLine(text);
  const hits = typed
    ? searchItems(typed.name, history.map((h) => h.name), TYPICAL_ITEMS, onList)
    : [];
  const addHit = (name: string) => {
    const prefix = [formatQty(typed?.quantity), typed?.unit].filter(Boolean).join(" ");
    add(prefix ? `${prefix} ${name}` : name);
    setText("");
  };

  const toggle = (i: Line) =>
    run({ type: "toggle", ids: i.ids, checked: !i.checked }, () => toggleGroceryItem(i.ids, !i.checked, i.name));
  // Removing is immediate; the Undo bar puts the rows back exactly as they were.
  const remove = (i: Line) =>
    run({ type: "remove", ids: i.ids }, async () => {
      const removed = removeGroceryItem(i.ids);
      offerUndo(`Removed ${capitalize(i.name)}`, async () => restoreGroceryItems(await removed));
      await removed;
    });
  const removeChecked = (count: number) =>
    run({ type: "clearChecked" }, async () => {
      const removed = clearChecked();
      offerUndo(`Removed ${count} checked item${count === 1 ? "" : "s"}`, async () => restoreGroceryItems(await removed));
      await removed;
    });

  const row = (i: Line, emoji: string) => {
    const bought = !i.checked ? lastPurchased.get(normalizeName(i.name)) : undefined;
    return (
      <SwipeRow key={i.key} onTap={() => setEditing(i.key)} onDelete={() => remove(i)}>
        <div className={`card flex select-none items-center gap-3 !py-3 ${i.checked ? "!bg-sand text-slate" : ""}`}>
          <button
            type="button"
            role="checkbox"
            aria-checked={i.checked}
            aria-label={`${i.checked ? "Uncheck" : "Check off"} ${i.name}`}
            onClick={(e) => {
              e.stopPropagation(); // only the box checks off; the rest of the card opens notes
              toggle(i);
            }}
            className="-m-2 shrink-0 p-2"
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-md border-2 transition-colors ${
                i.checked ? "border-accent bg-accent text-surface" : "border-taupe/70 bg-surface"
              }`}
              aria-hidden
            >
              {i.checked && (
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                </svg>
              )}
            </span>
          </button>
          <span className="text-xl" aria-hidden>{emoji}</span>
          <span className="min-w-0 flex-1">
            <span className={`block ${i.checked ? "line-through" : ""}`}>{i.label}</span>
            {i.notes.length > 0 && (
              <span className="block truncate text-xs italic text-slate">{i.notes.join(" · ")}</span>
            )}
            {i.recipes.length > 0 && (
              <span className="block truncate text-[11px] text-slate/70">For {i.recipes.join(", ")}</span>
            )}
            {bought && (
              <span className="block text-[11px] text-slate/70" suppressHydrationWarning>
                Last purchased {timeAgo(bought)}
              </span>
            )}
          </span>
          <button
            type="button"
            aria-label={`Delete ${i.name}`}
            className="hidden px-2 text-taupe md:block"
            onClick={(e) => {
              e.stopPropagation();
              remove(i);
            }}
          >
            ✕
          </button>
        </div>
      </SwipeRow>
    );
  };
  const editingLine = [...openLines, ...done].find((l) => l.key === editing) ?? null;

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add(text);
          setText("");
        }}
      >
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search or add an item (e.g. 2 lb chicken)"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
        />
        <button className="btn" disabled={!text.trim()}>Add</button>
      </form>

      {hits.length > 0 && (
        <ul aria-label="Matching items" className="card -mt-2 flex flex-col !p-1">
          {hits.map((h) => {
            const bought = lastPurchased.get(normalizeName(h.name));
            return (
              <li key={h.name}>
                <button
                  type="button"
                  onClick={() => addHit(h.name)}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left active:bg-line/60"
                >
                  <span className="text-xl" aria-hidden>{categorize(h.name).emoji}</span>
                  <span className="flex-1">{capitalize(h.name)}</span>
                  <span className="text-xs text-slate/80" suppressHydrationWarning>
                    {bought ? `bought ${timeAgo(bought)}` : h.source === "history" ? "past item" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {chips.length > 0 && !text.trim() && (
        <section aria-label="Quick add" className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-slate">Quick add</h2>
          <div className="flex flex-wrap gap-2">
            {chips.map((s) => (
              <span key={s} className="inline-flex items-center rounded-full border border-line bg-surface text-sm">
                {removable(s) && (
                  <button
                    type="button"
                    onClick={() => forget(s)}
                    aria-label={`Remove ${capitalize(s)} from quick add`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate/70 active:bg-line/60"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => add(s)}
                  className={`inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 active:bg-line/60 ${removable(s) ? "pl-0.5" : "pl-3"}`}
                >
                  <span aria-hidden>{categorize(s).emoji}</span>
                  {capitalize(s)}
                </button>
              </span>
            ))}
          </div>
          {(chipPool.length > chipLimit || chipLimit > QUICK_PAGE) && (
            <div className="flex justify-center gap-4">
              {chipPool.length > chipLimit && (
                <button type="button" className="text-sm font-medium text-accent underline" onClick={() => setChipLimit((n) => n + QUICK_PAGE)}>
                  More
                </button>
              )}
              {chipLimit > QUICK_PAGE && (
                <button type="button" className="text-sm text-slate underline" onClick={() => setChipLimit(QUICK_PAGE)}>
                  Show fewer
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {optimistic.length === 0 && (
        <p className="py-6 text-center text-slate">Your list is empty. Plan some meals, then add the week’s ingredients, or tap a quick-add item.</p>
      )}

      {groups.map(({ category, rows }) => (
        <section key={category} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-slate">{category}</h2>
          {rows.map(({ i, c }) => row(i, c.emoji))}
        </section>
      ))}

      {staples.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="on-hand">
          <div>
            <h2 id="on-hand" className="text-sm font-semibold text-slate">🧂 Usually on hand</h2>
            <p className="text-xs text-slate/80">Check the cupboard first. Swipe away anything you already have.</p>
          </div>
          <div className="flex flex-col gap-2 opacity-80">
            {staples.map((l) => row(l, categorize(l.name).emoji))}
          </div>
        </section>
      )}

      {done.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-slate">In the cart</h2>
          {done.map((i) => row(i, categorize(i.name).emoji))}
        </section>
      )}

      {optimistic.length > 0 && (
        <div className="flex flex-col gap-2 pt-2">
          {done.length > 0 && (
            <button className="btn-ghost" onClick={() => removeChecked(done.length)}>
              Remove checked items
            </button>
          )}
          <button className="btn-ghost !text-danger" onClick={() => setConfirmClear(true)}>
            Clear entire list
          </button>
          <p className="text-center text-xs text-taupe">Tap the box to check off · tap an item to add a note · swipe left to delete</p>
        </div>
      )}

      <GroceryItemSheet
        line={editingLine}
        onClose={() => setEditing(null)}
        onSave={(line, note) => {
          setEditing(null);
          const clean = note.trim() || null;
          if (clean === (line.notes[0] ?? null)) return;
          run({ type: "note", ids: line.ids, note: clean }, () => setGroceryNote(line.ids, note));
        }}
        onDelete={(line) => {
          setEditing(null);
          remove(line);
        }}
      />

      <ConfirmDialog
        open={confirmClear}
        title="Clear the whole list?"
        message={`This removes all ${optimistic.length} item${optimistic.length === 1 ? "" : "s"}, checked or not. It can’t be undone.`}
        confirmLabel="Clear list"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          run({ type: "clearAll" }, () => clearAllGroceries());
        }}
      />
    </div>
  );
}
