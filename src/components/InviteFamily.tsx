"use client";

import { useState } from "react";

/**
 * Shares a link that joins this household (groceries.cooking/join/<code>), so nobody has to
 * copy and type the invite code. Falls back to copying the link where there's no share sheet.
 */
export default function InviteFamily({ code, householdName }: { code: string; householdName: string }) {
  const [status, setStatus] = useState<string | null>(null);

  async function invite() {
    setStatus(null);
    const url = `${window.location.origin}/join/${code}`;
    const text = `Join ${householdName} on Get Groceries Get Cooking, so we can share recipes, the meal plan and the grocery list.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Join ${householdName}`, text, url });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setStatus("Invite link copied. Paste it into a message.");
    } catch {
      setStatus(url);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" className="btn-ghost w-full" onClick={invite}>
        Send an invite link
      </button>
      {status && <p className="break-all text-center text-sm text-slate" role="status">{status}</p>}
    </div>
  );
}
