"use client";

import { useActionState } from "react";
import { joinViaInvite } from "./actions";

export default function JoinButton({ code, name }: { code: string; name: string }) {
  const [msg, action, pending] = useActionState(() => joinViaInvite(code), null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <button className="btn !py-3 text-lg" disabled={pending}>{pending ? "Joining…" : `Join ${name}`}</button>
      {msg && <p className="text-sm text-danger" role="alert">{msg}</p>}
    </form>
  );
}
