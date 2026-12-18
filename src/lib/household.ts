import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Returns the signed-in user's household, or redirects to /setup, which makes one.
 * Wrapped in cache() so the layout and the page share one lookup per request.
 * Identity comes from locally-verified JWT claims (no extra network call).
 */
export const requireHousehold = cache(async () => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login");

  const { data: member, error } = await supabase
    .from("household_members")
    .select("household_id, households(id, name, invite_code, trial_ends_at, is_founder, stripe_customer_id, subscription_status, subscription_plan, current_period_end, cancel_at_period_end, bonus_recipes, share_code)")
    .eq("user_id", userId)
    .maybeSingle();
  // Surface real failures (e.g. missing table permissions) instead of looping to /setup.
  if (error) throw new Error(`Could not load household: ${error.message}`);
  if (!member) redirect("/setup");

  const household = Array.isArray(member.households)
    ? member.households[0]
    : member.households;
  if (!household) {
    throw new Error("Household exists but is not readable (check table permissions / RLS).");
  }
  return { supabase, userId, household };
});
