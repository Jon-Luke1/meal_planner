"use client";

import { useRef, useState, useTransition } from "react";
import { sendFeedback, type FeedbackKind } from "@/app/(app)/feedback-actions";

const KINDS: [FeedbackKind, string][] = [["idea", "💡 Idea"], ["problem", "🐞 Problem"], ["other", "💬 Other"]];

/** "Share feedback" in Home → Account: a short message, sent to the owner. */
export default function ShareFeedback() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  const open = () => {
    setSent(false);
    setError(null);
    dialog.current?.showModal();
  };

  return (
    <>
      <button type="button" className="btn-ghost w-full" onClick={open}>
        Share feedback
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && !pending && dialog.current?.close()}
        className="m-auto w-[min(90vw,24rem)] rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40"
      >
        {sent ? (
          <div className="flex flex-col gap-3 text-center" role="status">
            <h2 className="text-lg font-semibold">Thank you! 🙏</h2>
            <p className="text-sm text-slate">Your message is on its way. If you asked something, we’ll reply by email.</p>
            <button type="button" className="btn" onClick={() => dialog.current?.close()}>Done</button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              start(async () => {
                const res = await sendFeedback(kind, text);
                if ("error" in res) setError(res.error);
                else {
                  setText("");
                  setSent(true);
                }
              });
            }}
          >
            <div>
              <h2 className="text-lg font-semibold">Share feedback</h2>
              <p className="mt-1 text-sm text-slate">Ideas, problems, anything. It goes straight to the person who makes the app.</p>
            </div>
            <div role="radiogroup" aria-label="What kind of feedback" className="grid grid-cols-3 gap-2">
              {KINDS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  onClick={() => setKind(k)}
                  className={`rounded-lg border px-2 py-2 text-sm ${kind === k ? "border-accent-deep bg-sand/60 font-medium ring-2 ring-accent-deep" : "border-line bg-surface"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <textarea
              className="input min-h-32"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={4000}
              placeholder={kind === "problem" ? "What happened, and what were you trying to do?" : "What’s on your mind?"}
              aria-label="Your feedback"
              required
            />
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</button>
              <button className="btn" disabled={pending || !text.trim()}>{pending ? "Sending…" : "Send"}</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
