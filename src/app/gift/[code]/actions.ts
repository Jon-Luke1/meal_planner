"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isGiftCode } from "@/lib/gift";
import { createClient } from "@/lib/supabase/server";

const REASONS: Record<string, string> = {
  used: "This gift has already been used.",
  invalid: "This gift link doesn’t work.",
  own_gift: "That’s your own gift link. Send it to a friend!",
  subscribed: "Your household already has a paid plan, so there’s no trial to extend.",
  not_needed: "Your household doesn’t need it: you’re already set.",
};

/** Applies a 3-month gift to the signed-in user's household. */
export async function applyGift(code: string): Promise<string | null> {
  if (!isGiftCode(code)) return REASONS.invalid;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("redeem_trial_gift", { gift_code: code });
  if (error) return "Couldn’t apply the gift. Try again.";
  if (data !== "applied") return REASONS[String(data)] ?? REASONS.invalid;
  revalidatePath("/", "layout");
  redirect("/?gift=applied");
}
