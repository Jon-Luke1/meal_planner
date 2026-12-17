"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PENDING_SHARE_COOKIE, isShareToken } from "@/lib/share";
import { PENDING_INVITE_COOKIE } from "@/lib/invite";
import { PENDING_GIFT_COOKIE, isGiftCode } from "@/lib/gift";
import { SOURCE_COOKIE, parseSource } from "@/lib/source";

// Arrived from a shared recipe link? Go back and save it now that there is a household.
async function next() {
  const pending = (await cookies()).get(PENDING_SHARE_COOKIE)?.value;
  return isShareToken(pending) ? `/r/${pending}/save` : "/";
}
import { createClient } from "@/lib/supabase/server";

export async function createHousehold(_: string | null, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_household", {
    household_name: String(formData.get("name") || "Our household"),
  });
  if (error) return error.message;
  const jar = await cookies();
  jar.delete(PENDING_INVITE_COOKIE);
  // Record how this new household found the app (ad or referring site), if known.
  const { data: auth } = await supabase.auth.getUser();
  const source = parseSource(jar.get(SOURCE_COOKIE)?.value) ?? parseSource(auth.user?.user_metadata?.signup_source);
  if (source) await supabase.rpc("set_signup_source", { src: source });
  jar.delete(SOURCE_COOKIE);
  // Signed up from a 3-month gift link: apply it to the new household.
  const gift = formData.get("gift") ?? jar.get(PENDING_GIFT_COOKIE)?.value;
  if (isGiftCode(gift)) {
    await supabase.rpc("redeem_trial_gift", { gift_code: gift });
    jar.delete(PENDING_GIFT_COOKIE);
  }
  redirect(await next());
}

export async function joinHousehold(_: string | null, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_household", {
    code: String(formData.get("code")),
  });
  if (error) return error.message;
  const jar = await cookies();
  jar.delete(PENDING_INVITE_COOKIE);
  // Joining someone else's household: a gift doesn't apply there.
  jar.delete(PENDING_GIFT_COOKIE);
  redirect(await next());
}
