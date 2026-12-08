"use client";

import { useOptimistic, useState, useTransition } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import SwipeRow from "@/components/SwipeRow";
import { CATEGORIES, capitalize, categorize, normalizeName } from "@/lib/grocery";
import { formatQty, parseIngredientLine } from "@/lib/ingredients";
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

type Action =
  | { type: "toggle"; id: string; checked: boolean }
  | { type: "remove"; id: string }
  | { type: "add"; item: GroceryItem }
  | { type: "clearChecked" }
  | { type: "clearAll" };

function reducer(items: GroceryItem[], a: Action): GroceryItem[] {
  switch (a.type) {
    case "toggle": return items.map((i) => (i.id === a.id ? { ...i, checked: a.checked } : i));
    case "remove": return items.filter((i) => i.id !== a.id);
    case "add": return [...items, a.item];
    case "clearChecked": return items.filter((i) => !i.checked);
    case "clearAll": return [];
  }
}

export default function GroceryList({
  items,
  suggestions,
}: {
  items: GroceryItem[];
  suggestions: string[];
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

  const open = optimistic.filter((i) => !i.checked);
  const done = optimistic.filter((i) => i.checked);

  const groups = CATEGORIES.map((category) => ({
    category,
    rows: open
      .map((i) => ({ i, c: categorize(i.name) }))
      .filter((x) => x.c.category === category)
      .sort((a, b) => a.i.name.localeCompare(b.i.name)),
  })).filter((g) => g.rows.length);

  const onList = new Set(optimistic.map((i) => normalizeName(i.name)));
  const chips = suggestions.filter((s) => !onList.has(normalizeName(s))).slice(0, 12);

  const row = (i: GroceryItem, emoji: string) => (
    <SwipeRow
      key={i.id}
      onTap={() => run({ type: "toggle", id: i.id, checked: !i.checked }, () => toggleGroceryItem(i.id, !i.checked))}
      onDelete={() => run({ type: "remove", id: i.id }, () => removeGroceryItem(i.id))}
    >
      <div className={`card flex select-none items-center gap-3 !py-3 ${i.checked ? "!bg-sand text-slate" : ""}`}>
        <span className="text-xl" aria-hidden>{i.checked ? "✅" : emoji}</span>
        <span className={`flex-1 ${i.checked ? "line-through" : ""}`}>
          {[formatQty(i.quantity), i.unit, capitalize(i.name)].filter(Boolean).join(" ")}
        </span>
        <button
          type="button"
          aria-label={`Delete ${i.name}`}
          className="hidden px-2 text-taupe md:block"
          onClick={(e) => {
            e.stopPropagation();
            run({ type: "remove", id: i.id }, () => removeGroceryItem(i.id));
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
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add item (e.g. 2 lb chicken)" />
        <button className="btn" disabled={!text.trim()}>Add</button>
      </form>

      {chips.length > 0 && (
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
