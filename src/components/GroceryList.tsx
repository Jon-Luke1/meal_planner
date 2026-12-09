"use client";

import { useOptimistic, useState, useTransition } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import SwipeRow from "@/components/SwipeRow";
import { timeAgo } from "@/lib/dates";
import { CATEGORIES, COMMON_ITEMS, TYPICAL_ITEMS, capitalize, categorize, normalizeName, searchItems } from "@/lib/grocery";
import { formatQty, parseIngredientLine } from "@/lib/ingredients";
import { baseName, formatAmount, isStaple, mergeAmounts, pluralize } from "@/lib/combine";
import {
  addGroceryItem,
  clearAllGroceries,
  clearChecked,
  removeGroceryItem,
  toggleGroceryItem,
} from "@/app/(app)/groceries/actions";

export type GroceryItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  checked: boolean;
};

export type HistoryEntry = {
  name: string;
  timesAdded: number;
  lastPurchased: string | null;
};

/** One row on screen: every list item for the same ingredient, amounts combined. */
type Line = { key: string; ids: string[]; name: string; label: string; checked: boolean };

function toLines(items: GroceryItem[]): Line[] {
  const byBase = new Map<string, GroceryItem[]>();
  for (const i of items) {
    const k = baseName(i.name);
    byBase.set(k, [...(byBase.get(k) ?? []), i]);
  }
  return [...byBase.entries()].map(([k, rows]) => {
    const merged = mergeAmounts(rows);
    const amounts = merged.map(formatAmount).filter(Boolean).join(" + ");
    const name = capitalize(pluralize(rows[0].name, merged));
    return { key: `${rows[0].checked ? "x" : "o"}:${k}`, ids: rows.map((r) => r.id), name, label: amounts ? `${amounts} ${name}` : name, checked: rows[0].checked };
  });
}

type Action =
  | { type: "toggle"; ids: string[]; checked: boolean }
  | { type: "remove"; ids: string[] }
  | { type: "add"; item: GroceryItem }
  | { type: "clearChecked" }
  | { type: "clearAll" };

function reducer(items: GroceryItem[], a: Action): GroceryItem[] {
  switch (a.type) {
    case "toggle": return items.map((i) => (a.ids.includes(i.id) ? { ...i, checked: a.checked } : i));
    case "remove": return items.filter((i) => !a.ids.includes(i.id));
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
  const [text, setText] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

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

  // Quick-add chips: the household's frequently added items, then common staples.
  const frequent = history.filter((h) => h.timesAdded >= 1).map((h) => h.name);
  const chipPool = [...new Set([...frequent, ...COMMON_ITEMS].map(normalizeName))];
  const chips = chipPool.filter((s) => !onList.has(s)).slice(0, 12);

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

  const row = (i: Line, emoji: string) => (
    <SwipeRow
      key={i.key}
      onTap={() => run({ type: "toggle", ids: i.ids, checked: !i.checked }, () => toggleGroceryItem(i.ids, !i.checked, i.name))}
      onDelete={() => run({ type: "remove", ids: i.ids }, () => removeGroceryItem(i.ids))}
    >
      <div className={`card flex select-none items-center gap-3 !py-3 ${i.checked ? "!bg-sand text-slate" : ""}`}>
        <span className="text-xl" aria-hidden>{i.checked ? "✅" : emoji}</span>
        <span className="min-w-0 flex-1">
          <span className={`block ${i.checked ? "line-through" : ""}`}>
            {i.label}
          </span>
          {!i.checked && lastPurchased.get(normalizeName(i.name)) && (
            <span className="block text-xs text-slate/80" suppressHydrationWarning>
              Last purchased {timeAgo(lastPurchased.get(normalizeName(i.name)) as string)}
            </span>
          )}
        </span>
        <button
          type="button"
          aria-label={`Delete ${i.name}`}
          className="hidden px-2 text-taupe md:block"
          onClick={(e) => {
            e.stopPropagation();
            run({ type: "remove", ids: i.ids }, () => removeGroceryItem(i.ids));
          }}
        >
          ✕
        </button>
      </div>
    </SwipeRow>
  );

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
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm active:bg-line/60"
              >
                <span aria-hidden>{categorize(s).emoji}</span>
                {capitalize(s)}
              </button>
            ))}
          </div>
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
            <button className="btn-ghost" onClick={() => run({ type: "clearChecked" }, () => clearChecked())}>
              Remove checked items
            </button>
          )}
          <button className="btn-ghost !text-danger" onClick={() => setConfirmClear(true)}>
            Clear entire list
          </button>
          <p className="text-center text-xs text-taupe">Tap to check off · swipe left to delete</p>
        </div>
      )}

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
