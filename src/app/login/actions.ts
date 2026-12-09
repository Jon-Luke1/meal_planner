"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isShareToken } from "@/lib/share";
import { PENDING_INVITE_COOKIE, isInviteCode } from "@/lib/invite";

// After signing in from a shared recipe link, save that recipe and open it;
// from a household invite link, go back to it to join.
const afterAuth = (formData: FormData) => {
  const share = formData.get("share");
  const invite = formData.get("invite");
  if (isInviteCode(invite)) return `/join/${invite}`;
  return isShareToken(share) ? `/r/${share}/save` : "/";
};

export async function signIn(_: string | null, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) return error.message;
  redirect(afterAuth(formData));
}

export async function signUp(_: string | null, formData: FormData) {
  const supabase = await createClient();
  // A shared recipe link works as an invitation: put this email on the invite list first.
  const share = formData.get("share");
  if (isShareToken(share)) {
    await supabase.rpc("allow_email_via_share", { share_token: share, new_email: String(formData.get("email") ?? "") });
  }
  // So does a household invite link. Remember the code too, in case they confirm by email
  // and land on /setup instead of coming back to the link.
  const invite = formData.get("invite");
  if (isInviteCode(invite)) {
    await supabase.rpc("allow_email_via_invite", { code: invite, new_email: String(formData.get("email") ?? "") });
    (await cookies()).set(PENDING_INVITE_COOKIE, invite.toLowerCase(), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 7 * 86_400 });
  }
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) {
    // The database rejects emails that are not on the invite list; Supabase reports that generically.
    if (/database error saving new user/i.test(error.message)) {
      return "That email isn't on the invite list yet. Ask for an invitation, then try again.";
    }
    return error.message;
  }
  if (!data.session) return "Check your email to confirm your account, then sign in.";
  redirect(afterAuth(formData));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type ResetState = { ok: boolean; message: string } | null;

export async function requestPasswordReset(_: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { ok: false, message: "Enter your email address." };

  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/reset-password`,
  });
  if (error?.status === 429) {
    return { ok: false, message: "Too many requests. Please wait a few minutes and try again." };
  }
  // Same answer whether or not the email has an account, so this can't be used to probe for accounts.
  return { ok: true, message: "If that email has an account, a reset link is on its way. Check your inbox and spam folder." };
}
