"use client";

import { useState, useTransition } from "react";
import { getShareToken } from "@/app/(app)/recipes/actions";

/**
 * Shares a link to this recipe. People with an account get their own copy when they open it;
 * everyone else sees a preview and an offer to create a free account.
 */
export default function ShareRecipe({ recipeId, title, initialToken }: { recipeId: string; title: string; initialToken: string | null }) {
  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function share(t: string) {
    const url = `${window.location.origin}/r/${t}`;
    const text = `Here's a recipe for ${title} from Get Groceries Get Cooking`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied. Paste it into a message.");
    } catch {
      setStatus(url);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className="btn-ghost"
        disabled={pending}
        onClick={() => {
          setStatus(null);
          if (token) return void share(token);
          // First share: make the link, then open the share sheet (a second tap if the phone needs one).
          start(async () => {
            const t = await getShareToken(recipeId);
            if (!t) return setStatus("Couldn't make a share link. Try again.");
            setToken(t);
            await share(t);
          });
        }}
      >
        {pending ? "Making link…" : "📤 Share recipe"}
      </button>
      {status && <p className="break-all text-sm text-slate" role="status">{status}</p>}
    </div>
  );
}
