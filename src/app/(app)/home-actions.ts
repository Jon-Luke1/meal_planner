"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";

/** A one-time link for 3 months of Unlimited (founders only; a new link each time). */
export async function createGift(days: 90): Promise<{ code: string } | { error: string }> {
  if (days !== 90) return { error: "Pick a gift." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_trial_gift", { gift_days: days });
  if (error || typeof data !== "string") {
    return { error: /founders/i.test(error?.message ?? "") ? "Only founders can send 3-month gifts." : "Couldn’t make a link. Try again." };
  }
  return { code: data };
}

/** Unlinks Alexa (or another voice assistant) from your account. */
export async function unlinkVoice(id: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("voice_links").delete().eq("id", id);
  revalidatePath("/");
}

/** Renames the household (any member can). Returns an error message, or null when saved. */
export async function renameHousehold(name: string): Promise<string | null> {
  const clean = name.trim();
  if (!clean) return "Give your household a name.";
  if (clean.length > 60) return "Keep it under 60 characters.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("rename_household", { new_name: clean });
  if (error) return "Couldn’t rename it. Try again.";
  revalidatePath("/", "layout");
  return null;
}

/**
 * Deletes the signed-in account. If nobody else is in the household, the household and
 * everything in it go too, and its Stripe customer is deleted (which ends any subscription
 * right away). Otherwise the household stays for the others.
 */
export async function deleteAccount(confirm: string): Promise<string | null> {
  if (confirm.trim().toUpperCase() !== "DELETE") return "Type DELETE to confirm.";
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login");

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return "Account deletion isn’t available right now. Email support@groceries.cooking and we’ll do it for you.";
  }

  const { data: member } = await admin
    .from("household_members")
    .select("household_id, households(stripe_customer_id)")
    .eq("user_id", userId)
    .maybeSingle();

  if (member) {
    const { count } = await admin
      .from("household_members")
      .select("user_id", { count: "exact", head: true })
      .eq("household_id", member.household_id);
    if ((count ?? 1) <= 1) {
      const h = Array.isArray(member.households) ? member.households[0] : member.households;
      const customer = h?.stripe_customer_id as string | null | undefined;
      if (customer) {
        try {
          await stripe().customers.del(customer);
        } catch (e) {
          // Already gone is fine; anything else, stop before deleting data while billing continues.
          if ((e as { code?: string }).code !== "resource_missing") {
            console.error("Stripe customer delete failed", e);
            return "Couldn’t cancel your subscription. Try again, or email support@groceries.cooking.";
          }
        }
      }
      const { error } = await admin.from("households").delete().eq("id", member.household_id);
      if (error) return "Couldn’t delete your household. Try again.";
      // Its recipe photos too.
      const bucket = admin.storage.from("recipe-images");
      for (let i = 0; i < 20; i++) {
        const { data: files } = await bucket.list(member.household_id, { limit: 1000 });
        if (!files?.length) break;
        const { error: rmError } = await bucket.remove(files.map((f) => `${member.household_id}/${f.name}`));
        if (rmError) break;
      }
    }
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("Delete user failed", error);
    return "Couldn’t delete your account. Try again, or email support@groceries.cooking.";
  }

  // The session belongs to a deleted user now: clear it from this browser.
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  const jar = await cookies();
  for (const c of jar.getAll()) if (c.name.startsWith("sb-")) jar.delete(c.name);
  redirect("/welcome?deleted=1");
}
