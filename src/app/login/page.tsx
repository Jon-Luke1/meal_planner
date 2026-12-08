"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { signIn, signUp } from "./actions";
import Wordmark from "@/components/Wordmark";
import Illustration from "@/components/Illustration";

function LinkError() {
  const error = useSearchParams().get("error");
  if (error !== "link") return null;
  return (
    <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
      That link has expired or was already used. Request a new one with “Forgot password?”.
    </p>
  );
}

export default function LoginPage() {
  const [signInMsg, signInAction, signingIn] = useActionState(signIn, null);
  const [signUpMsg, signUpAction, signingUp] = useActionState(signUp, null);
  const msg = signInMsg ?? signUpMsg;
  // Kept in state so a failed attempt doesn't wipe the email (React resets uncontrolled form fields).
  const [email, setEmail] = useState("");

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <Link href="/" className="-mb-3 text-sm text-accent">← What is this?</Link>
      <Illustration name="pantry-shelf" className="w-full" />
      <h1 className="text-3xl font-bold"><Wordmark /></h1>
      <Suspense><LinkError /></Suspense>
      <p className="-mt-3 text-sm text-slate">Invite-only for now. Create your account with the email you were invited with.</p>
      <form className="flex flex-col gap-3">
        <input className="input" name="email" type="email" placeholder="Email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" name="password" type="password" placeholder="Password (6+ characters)" required minLength={6} autoComplete="current-password" />
        <button className="btn" formAction={signInAction} disabled={signingIn || signingUp}>Sign in</button>
        <button className="btn-ghost" formAction={signUpAction} disabled={signingIn || signingUp}>Create account</button>
        {msg && <p className="text-sm text-danger" role="alert">{msg}</p>}
        <Link href="/login/forgot" className="text-center text-sm text-accent">Forgot password?</Link>
      </form>
    </main>
  );
}
