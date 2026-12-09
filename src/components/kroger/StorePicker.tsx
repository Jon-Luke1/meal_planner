"use client";

import { useState, useTransition } from "react";
import { chooseStore, findStores } from "@/app/(app)/groceries/kroger/actions";
import type { KrogerStore } from "@/lib/kroger";

export default function StorePicker() {
  const [zip, setZip] = useState("");
  const [stores, setStores] = useState<KrogerStore[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <section className="card flex flex-col gap-3" aria-labelledby="pick-store">
      <h2 id="pick-store" className="font-semibold">Pick your store</h2>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const res = await findStores(zip);
            if (res.ok) setStores(res.stores);
            else setError(res.error);
          });
        }}
      >
        <input className="input" inputMode="numeric" autoComplete="postal-code" maxLength={5} placeholder="ZIP code"
          value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, ""))} aria-label="ZIP code" />
        <button className="btn" disabled={pending || zip.length !== 5}>{pending ? "…" : "Find"}</button>
      </form>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      {stores && !stores.length && <p className="text-sm text-slate">No Kroger stores found near that ZIP.</p>}
      {stores?.map((s) => (
        <button
          key={s.locationId}
          type="button"
          disabled={pending}
          onClick={() => start(() => chooseStore(s.locationId, s.name))}
          className="rounded-xl border border-line bg-surface p-3 text-left"
        >
          <span className="block font-medium">{s.name}</span>
          <span className="block text-sm text-slate">{s.address}</span>
        </button>
      ))}
    </section>
  );
}
