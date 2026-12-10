"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { switchHousehold } from "@/app/join/[code]/actions";

/**
 * Move to another household. On Home you type or paste its invite code or link; on an invite
 * link page the code is already known (`code`, with the new household's `targetName`).
 * Always confirms first, spelling out what happens to the household being left.
 */
export default function SwitchHousehold({
  currentName,
  alone,
  code,
  targetName,
}: {
  currentName: string;
  /** True when nobody else is in the current household, so leaving deletes it. */
  alone: boolean;
  code?: string;
  targetName?: string;
}) {
  const [open, setOpen] = useState(!!code);
  const [input, setInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const where = targetName ? `“${targetName}”` : "the other household";
  const message = alone
    ? `You’re the only one in “${currentName}”, so it will be deleted along with its recipes, meal plan and grocery list, and you’ll move to ${where}. This can’t be undone.`
    : `You’ll leave “${currentName}” (everyone else stays in it) and move to ${where}.`;

  function go() {
    setAsking(false);
    setError(null);
    start(async () => {
      const msg = await switchHousehold(code ?? input);
      if (msg) setError(msg);
    });
  }

  if (!open) {
    return (
      <button type="button" className="text-sm text-accent underline" onClick={() => setOpen(true)}>
        Switch to a different household
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {!code && (
        <>
          <label htmlFor="switch-code" className="text-sm font-medium">Switch to a different household</label>
          <p className="-mt-1 text-xs text-slate">Paste their invite link or type their invite code.</p>
          <input
            id="switch-code"
            className="input"
            placeholder="Invite code or link"
            autoCapitalize="off"
            autoCorrect="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          className={code ? "btn flex-1 !py-3 text-lg" : "btn flex-1"}
          disabled={pending || (!code && !input.trim())}
          onClick={() => setAsking(true)}
        >
          {pending ? "Switching…" : targetName ? `Switch to ${targetName}` : "Switch"}
        </button>
        {!code && (
          <button type="button" className="btn-ghost" onClick={() => { setOpen(false); setInput(""); setError(null); }}>
            Cancel
          </button>
        )}
      </div>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <ConfirmDialog
        open={asking}
        title={alone ? `Delete “${currentName}” and switch?` : `Leave “${currentName}”?`}
        message={message}
        confirmLabel={alone ? "Delete and switch" : "Switch"}
        onCancel={() => setAsking(false)}
        onConfirm={go}
      />
    </div>
  );
}
