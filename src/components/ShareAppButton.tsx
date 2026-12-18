"use client";

import { useState } from "react";
import { SHARE_APP_TEXT, shareAppUrl, shareLink } from "@/lib/share-app";

/** One tap to share the app with this household's friend link. */
export default function ShareAppButton({ code, label = "Share with a friend", className = "btn-ghost w-full" }: {
  code: string | null | undefined;
  label?: string;
  className?: string;
}) {
  const [status, setStatus] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className={className}
        onClick={async () => {
          setStatus(null);
          setStatus(await shareLink({ title: "Get Groceries Get Cooking", text: SHARE_APP_TEXT, url: shareAppUrl(window.location.origin, code) }));
        }}
      >
        {label}
      </button>
      {status && <p className="break-all text-center text-sm text-slate" role="status">{status}</p>}
    </div>
  );
}
