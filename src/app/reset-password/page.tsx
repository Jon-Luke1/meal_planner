"use client";

import { useActionState } from "react";
import { updatePassword } from "./actions";

export default function ResetPasswordPage() {
  const [msg, action, pending] = useActionState(updatePassword, null);
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 p-6">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <form action={action} className="flex flex-col gap-3">
        <input className="input" name="password" type="password" placeholder="New password (8+ characters)" required minLength={8} autoComplete="new-password" />
        <input className="input" name="confirm" type="password" placeholder="Confirm new password" required minLength={8} autoComplete="new-password" />
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save password"}</button>
        {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
      </form>
    </main>
  );
}
