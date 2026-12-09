"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PENDING_INVITE_COOKIE, isInviteCode } from "@/lib/invite";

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
