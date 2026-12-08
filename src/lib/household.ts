import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Returns the signed-in user's household, or redirects to /setup. */
export async function requireHousehold() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: member, error } = await supabase
    .from("household_members")
    .select("household_id, households(id, name, invite_code)")
    .eq("user_id", user.id)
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
  return { supabase, user, household };
}
