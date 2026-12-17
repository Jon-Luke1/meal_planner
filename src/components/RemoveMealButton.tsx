"use client";

import { useTransition } from "react";
import { removeMeal, restoreMeal } from "@/app/(app)/plan/actions";
import { useUndo } from "@/components/Undo";

/** The ✕ on a planned meal. Removes it straight away and offers Undo for a few seconds. */
export default function RemoveMealButton({ id, title }: { id: string; title: string }) {
  const [pending, startTransition] = useTransition();
  const offerUndo = useUndo();
  return (
    <button
      type="button"
      className="px-2 text-taupe disabled:opacity-40"
      aria-label={`Remove ${title}`}
      disabled={pending}
      onClick={() => {
        const removed = removeMeal(id);
        offerUndo(`Removed ${title}`, async () => {
          const m = await removed;
          if (m) await restoreMeal(m);
        });
        startTransition(async () => { await removed; });
      }}
    >
      ✕
    </button>
  );
}
