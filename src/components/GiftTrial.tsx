"use client";

import { useRef, useState, useTransition } from "react";
import { createGift } from "@/app/(app)/home-actions";

type Days = 14 | 90;

/**
 * "Send a friend a free trial". Everyone shares a 14-day link (made ahead of time, so the share
 * sheet opens straight from the tap). Founders first choose 14 days or 3 months; each 3-month
 * link is new and works for one person.
 */
export default function GiftTrial({ code14, founder, from }: { code14: string | null; founder: boolean; from: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [days, setDays] = useState<Days>(14);
  const [code90, setCode90] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function share(d: Days, code: string | null) {
    setStatus(null);
    const url = code ? `${window.location.origin}/gift/${code}` : window.location.origin;
    const text =
      d === 90
        ? `I’m giving you 3 months free of Get Groceries Get Cooking. It plans our meals and writes the grocery list.`
        : `Try Get Groceries Get Cooking free for 14 days. It plans our meals and writes the grocery list.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `A free trial from ${from}`, text, url });
        if (d === 90) setCode90(null); // that link is spoken for
        dialog.current?.close();
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setStatus("Link copied. Paste it into a message.");
      if (d === 90) setCode90(null);
    } catch {
      setStatus(url);
    }
  }

  function choose(d: Days) {
    setDays(d);
    setStatus(null);
    if (d === 90 && !code90) {
      start(async () => {
        const res = await createGift(90);
        if ("code" in res) setCode90(res.code);
        else setStatus(res.error);
      });
    }
  }

  if (!founder) {
    return (
      <div className="flex flex-col gap-1">
        <button type="button" className="btn-ghost w-full" onClick={() => share(14, code14)}>
          🎁 Send a friend a free trial
        </button>
        {status && <p className="break-all text-center text-sm text-slate" role="status">{status}</p>}
      </div>
    );
  }

  const ready = days === 14 ? true : !!code90 && !pending;
  return (
    <>
      <button type="button" className="btn-ghost w-full" onClick={() => dialog.current?.showModal()}>
        🎁 Send a friend a free trial
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(90vw,22rem)] rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40"
      >
        <h2 className="text-lg font-semibold">Send a free trial</h2>
        <p className="mt-1 text-sm text-slate">As a founder, you can give friends a longer trial.</p>
        <div role="radiogroup" aria-label="Trial length" className="mt-4 grid grid-cols-2 gap-3">
          {([14, 90] as Days[]).map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={days === d}
              onClick={() => choose(d)}
              className={`card flex flex-col items-center !p-3 ${days === d ? "!border-accent-deep bg-sand/60 ring-2 ring-accent-deep" : ""}`}
            >
              <span className="text-xl font-bold">{d === 90 ? "3 months" : "14 days"}</span>
              <span className="text-xs text-slate">{d === 90 ? "One friend per link" : "Share with anyone"}</span>
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            type="button"
            className="btn"
            disabled={!ready}
            onClick={() => share(days, days === 90 ? code90 : code14)}
          >
            {days === 90 && pending ? "Making link…" : "Share link"}
          </button>
        </div>
        {status && <p className="mt-3 break-all text-center text-sm text-slate" role="status">{status}</p>}
      </dialog>
    </>
  );
}
