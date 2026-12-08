"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestPasswordReset } from "../actions";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  const [email, setEmail] = useState("");
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 p-6">
      <Link href="/login" className="text-sm text-accent">← Back to sign in</Link>
      <h1 className="text-3xl font-bold">Reset your password</h1>
      <p className="text-slate">Enter your email and we’ll send you a link to choose a new password.</p>
      <form action={action} className="flex flex-col gap-3">
        <input className="input" name="email" type="email" placeholder="Email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
        {state && <p role="status" className={`text-sm ${state.ok ? "text-accent" : "text-danger"}`}>{state.message}</p>}
      </form>
    </main>
  );
}
