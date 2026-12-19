"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { signIn, signUp } from "./actions";
import Wordmark, { SiteUrl } from "@/components/Wordmark";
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
  // Search params (error links, shared-recipe sign-ups) need a Suspense boundary on a prerendered page.
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const share = params.get("share");
  const invite = params.get("invite");
  const next = params.get("next")?.startsWith("/alexa/link?") ? params.get("next") : null;
  const gift = params.get("gift");
  const isNew = params.get("new") === "1";
  const [signInMsg, signInAction, signingIn] = useActionState(signIn, null);
  const [signUpMsg, signUpAction, signingUp] = useActionState(signUp, null);
  const msg = signInMsg ?? signUpMsg;
  // Kept in state so a failed attempt doesn't wipe the email (React resets uncontrolled form fields).
  const [email, setEmail] = useState("");

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <SiteUrl />
      <Link href="/" className="-mb-3 text-sm text-accent">← What is this?</Link>
      <Illustration name="pantry-shelf" className="w-full" />
      <h1><Wordmark size="lg" /></h1>
      <LinkError />
      {next ? (
        <p className="-mt-3 rounded-lg bg-sand p-3 text-sm">Sign in to link Alexa to your grocery list.</p>
      ) : invite ? (
        <p className="-mt-3 rounded-lg bg-sand p-3 text-sm">
          {isNew
            ? "Create your account and you’ll join the household that invited you."
            : "Sign in and you’ll join the household that invited you."}
        </p>
      ) : share ? (
        <p className="-mt-3 rounded-lg bg-sand p-3 text-sm">
          {isNew
            ? "Create your free account to save the shared recipe. No card needed."
            : "Sign in and the shared recipe will be saved to your recipes."}
        </p>
      ) : gift ? (
        <p className="-mt-3 rounded-lg bg-sand p-3 text-sm">
          🎁 {isNew ? "Create your free account to claim your gift. No card needed." : "Sign in to claim your gift."}
        </p>
      ) : isNew ? (
        <p className="-mt-3 text-sm text-slate">Free to use, no card needed.</p>
      ) : null}
      <form className="flex flex-col gap-3">
        {share && <input type="hidden" name="share" value={share} />}
        {invite && <input type="hidden" name="invite" value={invite} />}
        {gift && <input type="hidden" name="gift" value={gift} />}
        {next && <input type="hidden" name="next" value={next} />}
        <input className="input" name="email" type="email" placeholder="Email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" name="password" type="password" placeholder="Password (6+ characters)" required minLength={6} autoComplete="current-password" />
        {isNew ? (
          <>
            <button className="btn" formAction={signUpAction} disabled={signingIn || signingUp}>{invite ? "Create account" : "Create free account"}</button>
            <button className="btn-ghost" formAction={signInAction} disabled={signingIn || signingUp}>I already have an account: sign in</button>
          </>
        ) : (
          <>
            <button className="btn" formAction={signInAction} disabled={signingIn || signingUp}>Sign in</button>
            <button className="btn-ghost" formAction={signUpAction} disabled={signingIn || signingUp}>Create account</button>
          </>
        )}
        {msg && <p className="text-sm text-danger" role="alert">{msg}</p>}
        <Link href="/login/forgot" className="text-center text-sm text-accent">Forgot password?</Link>
        <p className="text-center text-xs text-slate">
          By creating an account you agree to the <Link href="/terms" className="underline">Terms</Link> and{" "}
          <Link href="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </form>
    </main>
  );
}
