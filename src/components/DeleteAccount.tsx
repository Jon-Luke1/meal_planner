"use client";

import { useRef, useState, useTransition } from "react";
import { deleteAccount } from "@/app/(app)/home-actions";

/** "Delete my account", behind a dialog that needs DELETE typed in. */
export default function DeleteAccount({ householdName, alone, paying }: { householdName: string; alone: boolean; paying: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <button type="button" className="self-center text-sm text-danger underline" onClick={() => dialog.current?.showModal()}>
        Delete my account
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && !pending && dialog.current?.close()}
        className="m-auto w-[min(90vw,22rem)] rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40"
      >
        <h2 className="text-lg font-semibold">Delete your account?</h2>
        <div className="mt-2 flex flex-col gap-2 text-sm text-slate">
          {alone ? (
            <p>
              This permanently deletes your account and <strong className="text-ink">“{householdName}”</strong>, with all
              its recipes, meal plans and grocery lists.{paying && " Your subscription ends right away, with no further charges."}
            </p>
          ) : (
            <p>
              This permanently deletes your account. You’ll be removed from “{householdName}”, and its recipes and lists
              stay for the others in it.
            </p>
          )}
          <p>This can’t be undone.</p>
        </div>
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => setError(await deleteAccount(text)));
          }}
        >
          <label className="text-sm">
            Type <strong>DELETE</strong> to confirm
            <input
              className="input mt-1"
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              aria-label="Type DELETE to confirm"
            />
          </label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</button>
            <button
              className="inline-flex items-center justify-center rounded-lg bg-danger px-4 py-2 font-medium text-surface active:opacity-80 disabled:opacity-50"
              disabled={pending || text.trim().toUpperCase() !== "DELETE"}
            >
              {pending ? "Deleting…" : "Delete forever"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
