"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "./actions";
import Illustration from "@/components/Illustration";

export default function LoginPage() {
  const [signInMsg, signInAction, signingIn] = useActionState(signIn, null);
  const [signUpMsg, signUpAction, signingUp] = useActionState(signUp, null);
  const msg = signInMsg ?? signUpMsg;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <Link href="/" className="-mb-3 text-sm text-accent">← What is this?</Link>
      <Illustration name="pantry-shelf" className="w-full" />
      <h1 className="text-3xl font-bold">Meal Planner</h1>
      <form className="flex flex-col gap-3">
        <input className="input" name="email" type="email" placeholder="Email" required autoComplete="email" />
        <input className="input" name="password" type="password" placeholder="Password (6+ characters)" required minLength={6} autoComplete="current-password" />
        <button className="btn" formAction={signInAction} disabled={signingIn || signingUp}>Sign in</button>
        <button className="btn-ghost" formAction={signUpAction} disabled={signingIn || signingUp}>Create account</button>
        {msg && <p className="text-sm text-danger">{msg}</p>}
      </form>
    </main>
  );
}
