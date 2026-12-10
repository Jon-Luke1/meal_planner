"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { PENDING_INVITE_COOKIE, inviteCodeFrom, isInviteCode } from "@/lib/invite";

export async function joinViaInvite(code: string): Promise<string | null> {
  if (!isInviteCode(code)) return "That invite link isn't valid.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_household", { code });
  if (error) {
    if (/already in a household/i.test(error.message)) return "You're already part of a household.";
    if (/invite list/i.test(error.message)) return "Your account isn't on the invite list yet. Ask whoever invited you to add your email.";
    return "Couldn't join. Check the link and try again.";
  }
  (await cookies()).delete(PENDING_INVITE_COOKIE);
  redirect("/");
}

/** Leave the current household for the one with this invite code (deleting the old one if now empty). */
export async function switchHousehold(input: string): Promise<string | null> {
  const code = inviteCodeFrom(input);
  if (!code) return "That doesn't look like an invite code or link.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("switch_household", { code });
  if (error) {
    if (/invalid invite code/i.test(error.message)) return "No household has that invite code. Check it and try again.";
    if (/invite list/i.test(error.message)) return "Your account isn't on the invite list yet.";
    return "Couldn't switch households. Try again.";
  }
  (await cookies()).delete(PENDING_INVITE_COOKIE);
  revalidatePath("/", "layout");
  redirect("/");
}
