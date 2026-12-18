"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireHousehold } from "@/lib/household";
import { accessFor, type Plan } from "@/lib/billing";
import { billingConfigured, priceFor, stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "groceries.cooking";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** The household's Stripe customer, created on first checkout. */
async function customerFor(household: { id: string; name: string; stripe_customer_id: string | null }, email?: string) {
  if (household.stripe_customer_id) return household.stripe_customer_id;
  const customer = await stripe().customers.create(
    { email, name: household.name, metadata: { household_id: household.id } },
    { idempotencyKey: `customer-${household.id}` },
  );
  const admin = createAdminClient();
  // Only fill an empty slot, so two taps at once can't leave two customers on file.
  await admin.from("households").update({ stripe_customer_id: customer.id })
    .eq("id", household.id).is("stripe_customer_id", null);
  const { data } = await admin.from("households").select("stripe_customer_id").eq("id", household.id).single();
  return (data?.stripe_customer_id as string | null) ?? customer.id;
}

export async function startCheckout(plan: Plan): Promise<{ error: string } | void> {
  if (plan !== "monthly" && plan !== "yearly") return { error: "Pick a plan." };
  if (!billingConfigured()) return { error: "Payments aren’t set up yet." };
  const { supabase, household } = await requireHousehold();
  const access = accessFor(household);
  if (access.kind === "subscribed") return openPortal();
  if (access.kind === "founder") return { error: "Your household is free for good." };

  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims.email === "string" ? claims.claims.email : undefined;

  let url: string | null;
  try {
    const customer = await customerFor(household, email);
    const origin = await siteOrigin();
    // Subscribing during a 3-month gift: no charge until the gift runs out (Stripe needs a trial end
    // at least 48 hours away).
    const trialEnd = access.kind === "gift" ? Math.floor(new Date(access.endsAt).getTime() / 1000) : 0;
    const keepTrial = trialEnd > Date.now() / 1000 + 49 * 3600;
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: household.id,
      line_items: [{ price: priceFor(plan), quantity: 1 }],
      metadata: { household_id: household.id },
      subscription_data: {
        metadata: { household_id: household.id },
        ...(keepTrial ? { trial_end: trialEnd } : {}),
      },
      allow_promotion_codes: true,
      success_url: `${origin}/billing?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/billing`,
    });
    url = session.url;
  } catch (e) {
    console.error("Checkout failed", e);
    return { error: "Couldn’t reach the payment page. Try again in a moment." };
  }
  if (!url) return { error: "Couldn’t reach the payment page. Try again in a moment." };
  redirect(url);
}

export async function openPortal(): Promise<{ error: string } | void> {
  if (!billingConfigured()) return { error: "Payments aren’t set up yet." };
  const { household } = await requireHousehold();
  if (!household.stripe_customer_id) return { error: "No plan to manage yet." };
  let url: string;
  try {
    const session = await stripe().billingPortal.sessions.create({
      customer: household.stripe_customer_id,
      return_url: `${await siteOrigin()}/billing`,
    });
    url = session.url;
  } catch (e) {
    console.error("Portal failed", e);
    return { error: "Couldn’t open billing settings. Try again in a moment." };
  }
  redirect(url);
}
