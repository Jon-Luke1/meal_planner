"use client";

import { useState, useTransition } from "react";
import { applyGift } from "./actions";

export default function ApplyGift({ code, householdName }: { code: string; householdName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button
        className="btn !py-3 text-lg"
        disabled={pending}
        onClick={() => start(async () => setError(await applyGift(code)))}
      >
        {pending ? "Adding…" : `Add 3 months of Unlimited to ${householdName}`}
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
