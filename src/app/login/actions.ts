"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isShareToken } from "@/lib/share";
import { PENDING_INVITE_COOKIE, isInviteCode } from "@/lib/invite";
import { PENDING_GIFT_COOKIE, isGiftCode } from "@/lib/gift";
import { SOURCE_COOKIE, parseSource } from "@/lib/source";

// After signing in from a shared recipe link, save that recipe and open it;
// from a household invite link, go back to it to join.
const afterAuth = (formData: FormData) => {
  const share = formData.get("share");
  const invite = formData.get("invite");
  const gift = formData.get("gift");
  if (isInviteCode(invite)) return `/join/${invite}`;
  if (isGiftCode(gift)) return `/gift/${gift.toLowerCase()}`;
  // Back to linking Alexa (the only page that sends people here with a "next").
  const next = formData.get("next");
  if (typeof next === "string" && next.startsWith("/alexa/link?")) return next;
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
  // Signing up from a household invite link: remember the code, in case they confirm by email
  // and land on /setup instead of coming back to the link.
  const invite = formData.get("invite");
  if (isInviteCode(invite)) {
    (await cookies()).set(PENDING_INVITE_COOKIE, invite.toLowerCase(), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 7 * 86_400 });
  }
  // From a gift link: remember it, so /setup applies it after they confirm their email.
  const gift = formData.get("gift");
  if (isGiftCode(gift)) {
    (await cookies()).set(PENDING_GIFT_COOKIE, gift.toLowerCase(), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 7 * 86_400 });
  }
  // Where they came from (an ad or another site), kept with the account too, in case they confirm
  // their email in a different browser than the one with the cookie.
  const source = parseSource((await cookies()).get(SOURCE_COOKIE)?.value);
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
    // Kept with the account too, in case they confirm their email in another browser.
    options: {
      data: {
        ...(source ? { signup_source: source } : {}),
        ...(isInviteCode(invite) ? { invite: invite.toLowerCase() } : {}),
        ...(isGiftCode(gift) ? { gift: gift.toLowerCase() } : {}),
      },
    },
  });
  if (error) return error.message;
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
