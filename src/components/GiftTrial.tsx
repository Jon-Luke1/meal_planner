"use client";

import { useRef, useState, useTransition } from "react";
import { createGift } from "@/app/(app)/home-actions";

type Choice = "share" | "gift";

/** The app's address with a tag, so sign-ups from friends' links show up as "friend" in the source report. */
const shareUrl = (origin: string) => `${origin}/?utm_source=friend&utm_medium=share`;
const SHARE_TEXT = "I’ve been using Get Groceries Get Cooking to plan meals and make our grocery list. It’s free:";

/**
 * "Share with a friend": opens the share sheet with a link to the app. Founders can instead send a
 * one-time link for 3 months of Unlimited (a new link each time, for one person).
 */
export default function GiftTrial({ founder, from }: { founder: boolean; from: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<Choice>("share");
  const [giftCode, setGiftCode] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function share(c: Choice) {
    setStatus(null);
    const origin = window.location.origin;
    const gift = c === "gift" && giftCode;
    const url = gift ? `${origin}/gift/${giftCode}` : shareUrl(origin);
    const text = gift
      ? `I’m giving you 3 months of Get Groceries Get Cooking Unlimited. It plans our meals and writes the grocery list.`
      : SHARE_TEXT;
    const title = gift ? `A gift from ${from}` : "Get Groceries Get Cooking";
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        if (gift) setGiftCode(null); // that link is spoken for
        dialog.current?.close();
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setStatus("Link copied. Paste it into a message.");
      if (gift) setGiftCode(null);
    } catch {
      setStatus(url);
    }
  }

  function choose(c: Choice) {
    setChoice(c);
    setStatus(null);
    if (c === "gift" && !giftCode) {
      start(async () => {
        const res = await createGift(90);
        if ("code" in res) setGiftCode(res.code);
        else setStatus(res.error);
      });
    }
  }

  if (!founder) {
    return (
      <div className="flex flex-col gap-1">
        <button type="button" className="btn-ghost w-full" onClick={() => share("share")}>
          Share with a friend
        </button>
        {status && <p className="break-all text-center text-sm text-slate" role="status">{status}</p>}
      </div>
    );
  }

  const ready = choice === "share" || (!!giftCode && !pending);
  return (
    <>
      <button type="button" className="btn-ghost w-full" onClick={() => dialog.current?.showModal()}>
        Share with a friend
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(90vw,22rem)] rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40"
      >
        <h2 className="text-lg font-semibold">Share with a friend</h2>
        <p className="mt-1 text-sm text-slate">As a founder, you can also give a friend 3 months of Unlimited.</p>
        <div role="radiogroup" aria-label="What to send" className="mt-4 grid grid-cols-2 gap-3">
          {(["share", "gift"] as Choice[]).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={choice === c}
              onClick={() => choose(c)}
              className={`card flex flex-col items-center !p-3 text-center ${choice === c ? "!border-accent-deep bg-sand/60 ring-2 ring-accent-deep" : ""}`}
            >
              <span className="text-base font-bold">{c === "gift" ? "🎁 3 months" : "The app"}</span>
              <span className="text-xs text-slate">{c === "gift" ? "Unlimited, one friend per link" : "Free plan, share with anyone"}</span>
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="btn" disabled={!ready} onClick={() => share(choice)}>
            {choice === "gift" && pending ? "Making link…" : "Share link"}
          </button>
        </div>
        {status && <p className="mt-3 break-all text-center text-sm text-slate" role="status">{status}</p>}
      </dialog>
    </>
  );
}
