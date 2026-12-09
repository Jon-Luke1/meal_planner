"use client";

import { useState, useTransition } from "react";
import {
  changeStore,
  disconnectKroger,
  rememberProduct,
  searchKroger,
  sendToKroger,
} from "@/app/(app)/groceries/kroger/actions";
import type { KrogerProduct } from "@/lib/kroger";

export type ReviewLine = {
  key: string; // the item's base name, used to remember product choices
  label: string; // "2 lb Chicken thigh"
  staple: boolean;
  quantity: number;
  product: KrogerProduct | null;
  remembered: boolean;
};

type State = { include: boolean; quantity: number; product: KrogerProduct | null };

const money = (n: number) => "$" + n.toFixed(2);

export default function KrogerReview({
  lines,
  storeName,
  searchFailed,
}: {
  lines: ReviewLine[];
  storeName: string;
  searchFailed: boolean;
}) {
  const [state, setState] = useState<Record<string, State>>(() =>
    Object.fromEntries(lines.map((l) => [l.key, { include: !l.staple && !!l.product, quantity: l.quantity, product: l.product }])),
  );
  const [modality, setModality] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [editing, setEditing] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string; reconnect?: boolean } | null>(null);
  const [pending, start] = useTransition();

  const update = (key: string, patch: Partial<State>) => setState((s) => ({ ...s, [key]: { ...s[key], ...patch } }));
  const chosen = lines.filter((l) => state[l.key].include && state[l.key].product);
  const total = chosen.reduce((t, l) => t + (state[l.key].product?.price ?? 0) * state[l.key].quantity, 0);
  const priced = chosen.every((l) => state[l.key].product?.price != null);
  const toBuy = lines.filter((l) => !l.staple);
  const staples = lines.filter((l) => l.staple);

  function send() {
    setResult(null);
    start(async () => {
      const res = await sendToKroger(
        chosen.map((l) => ({ upc: state[l.key].product!.upc, quantity: state[l.key].quantity })),
        modality,
      );
      setResult(
        res.ok
          ? { ok: true, text: `Added ${res.count} item${res.count === 1 ? "" : "s"} to your Kroger cart.` }
          : { ok: false, text: res.error, reconnect: res.reconnect },
      );
    });
  }

  const row = (l: ReviewLine) => {
    const s = state[l.key];
    return (
      <li key={l.key} className="card flex flex-col gap-2 !p-3">
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-5 w-5 accent-[var(--color-accent)]"
            checked={s.include}
            disabled={!s.product}
            onChange={(e) => update(l.key, { include: e.target.checked })}
            aria-label={`Include ${l.label}`}
          />
          {s.product?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.product.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-white object-contain" loading="lazy" />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-canvas text-xl" aria-hidden>🛒</span>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{l.label}</div>
            {s.product ? (
              <div className="text-sm text-slate">
                {s.product.description}
                {s.product.size && <span> · {s.product.size}</span>}
                {s.product.price != null && (
                  <span className="text-ink">
                    {" "}· {money(s.product.price)}
                    {s.product.regularPrice && s.product.regularPrice > s.product.price && (
                      <span className="ml-1 text-xs text-slate line-through">{money(s.product.regularPrice)}</span>
                    )}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-sm text-danger">No match found at this store.</div>
            )}
            <button type="button" className="mt-1 text-sm text-accent" onClick={() => setEditing(editing === l.key ? null : l.key)}>
              {editing === l.key ? "Close" : s.product ? "Change product" : "Search Kroger"}
            </button>
          </div>
          {s.product && (
            <div className="flex shrink-0 items-center gap-1" aria-label={`Quantity for ${l.label}`}>
              <button type="button" className="h-8 w-8 rounded-full border border-line" onClick={() => update(l.key, { quantity: Math.max(1, s.quantity - 1) })} aria-label="Fewer">−</button>
              <span className="w-6 text-center tabular-nums">{s.quantity}</span>
              <button type="button" className="h-8 w-8 rounded-full border border-line" onClick={() => update(l.key, { quantity: Math.min(99, s.quantity + 1) })} aria-label="More">+</button>
            </div>
          )}
        </div>
        {editing === l.key && (
          <ProductSearch
            initial={l.key}
            onPick={(p) => {
              update(l.key, { product: p, include: true });
              setEditing(null);
              void rememberProduct(l.key, p);
            }}
          />
        )}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-slate">Store: <span className="font-medium text-ink">{storeName}</span></span>
        <span className="flex gap-3">
          <button type="button" className="text-accent" onClick={() => start(() => changeStore())}>Change store</button>
          <button type="button" className="text-slate" onClick={() => start(() => disconnectKroger())}>Disconnect</button>
        </span>
      </div>
      {searchFailed && <p className="text-sm text-danger">Some items couldn&apos;t be looked up. Use “Search Kroger” to find them.</p>}

      <ul className="flex flex-col gap-2">{toBuy.map(row)}</ul>

      {staples.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-slate">🧂 Usually on hand <span className="font-normal">(not added unless you tick them)</span></h2>
          <ul className="flex flex-col gap-2 opacity-90">{staples.map(row)}</ul>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-16 z-10 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-col gap-2">
          {result && (
            <p className={`text-sm ${result.ok ? "text-accent" : "text-danger"}`} role="status">
              {result.text}{" "}
              {result.ok && <a className="underline" href="https://www.kroger.com/cart" target="_blank" rel="noreferrer">Open cart ↗</a>}
              {result.reconnect && <a className="underline" href="/api/kroger/connect">Connect again</a>}
            </p>
          )}
          <div className="flex items-center gap-2">
            <div className="flex rounded-full border border-line p-0.5 text-sm" role="group" aria-label="Pickup or delivery">
              {(["PICKUP", "DELIVERY"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={modality === m} onClick={() => setModality(m)}
                  className={`rounded-full px-3 py-1 ${modality === m ? "bg-accent text-surface" : "text-slate"}`}>
                  {m === "PICKUP" ? "Pickup" : "Delivery"}
                </button>
              ))}
            </div>
            <button className="btn flex-1" disabled={pending || !chosen.length} onClick={send}>
              {pending ? "Adding…" : `Add ${chosen.length} to cart${total && priced ? ` · ~${money(total)}` : ""}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductSearch({ initial, onPick }: { initial: string; onPick: (p: KrogerProduct) => void }) {
  const [term, setTerm] = useState(initial);
  const [products, setProducts] = useState<KrogerProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-canvas p-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const res = await searchKroger(term);
            if (res.ok) setProducts(res.products);
            else setError(res.error);
          });
        }}
      >
        <input className="input" type="search" enterKeyHint="search" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search Kroger products" />
        <button className="btn-ghost" disabled={pending || !term.trim()}>{pending ? "…" : "Search"}</button>
      </form>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      {products && !products.length && <p className="text-sm text-slate">Nothing found. Try a simpler search.</p>}
      {products?.map((p) => (
        <button key={p.upc} type="button" onClick={() => onPick(p)} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-2 text-left text-sm">
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded bg-white object-contain" loading="lazy" />
          ) : <span className="h-12 w-12 shrink-0 rounded bg-sand" aria-hidden />}
          <span className="min-w-0">
            <span className="block">{p.description}</span>
            <span className="text-xs text-slate">{[p.brand, p.size, p.price != null ? money(p.price) : null].filter(Boolean).join(" · ")}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
