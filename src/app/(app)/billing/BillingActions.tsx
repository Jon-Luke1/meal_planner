"use client";

import { useState, useTransition } from "react";
import { PLANS, type Plan } from "@/lib/billing";
import { openPortal, startCheckout } from "./actions";

export default function BillingActions({ mode, trial = false }: { mode: "choose" | "manage"; trial?: boolean }) {
  const [plan, setPlan] = useState<Plan>("yearly");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const go = (fn: () => Promise<{ error: string } | void>) => {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res?.error) setError(res.error);
    });
  };

  if (mode === "manage") {
    return (
      <div className="flex flex-col gap-2">
        <button className="btn" disabled={pending} onClick={() => go(openPortal)}>
          {pending ? "Opening…" : "Manage plan, card or invoices"}
        </button>
        <p className="text-sm text-slate">Switch plans or cancel anytime. Opens a secure page run by Stripe.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Plan" className="grid grid-cols-2 gap-3">
        {(Object.keys(PLANS) as Plan[]).map((p) => {
          const info = PLANS[p];
          const selected = plan === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPlan(p)}
              className={`card relative flex flex-col items-start gap-0.5 !p-3 text-left transition ${
                selected ? "!border-accent-deep bg-sand/60 ring-2 ring-accent-deep" : "opacity-80"
              }`}
            >
              {info.note && (
                <span className="absolute -top-2.5 right-2 rounded-full bg-accent-deep px-2 py-0.5 text-[11px] font-semibold text-surface">
                  {info.note}
                </span>
              )}
              <span className="text-sm text-slate">{info.label}</span>
              <span className="text-xl font-bold">
                {info.price}<span className="text-sm font-normal text-slate">/{info.per}</span>
              </span>
            </button>
          );
        })}
      </div>
      <button className="btn !py-3 text-lg" disabled={pending} onClick={() => go(() => startCheckout(plan))}>
        {pending ? "Opening checkout…" : `Subscribe ${PLANS[plan].label.toLowerCase()}`}
      </button>
      {trial && <p className="-mt-1 text-center text-sm text-slate">No charge until your free trial ends.</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
