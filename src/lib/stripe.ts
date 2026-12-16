import Stripe from "stripe";
import type { Plan } from "@/lib/billing";
import { createAdminClient } from "@/lib/supabase/admin";
import { subscriptionFields } from "@/lib/billing";

let client: Stripe | null = null;

/** Server-only Stripe client. Test-mode keys (sk_test_...) charge nothing. */
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(key);
  return client;
}

export function billingConfigured(): boolean {
  return !!(
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_PRICE_MONTHLY &&
    process.env.STRIPE_PRICE_YEARLY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function priceFor(plan: Plan): string {
  const id = plan === "yearly" ? process.env.STRIPE_PRICE_YEARLY : process.env.STRIPE_PRICE_MONTHLY;
  if (!id) throw new Error(`Price for ${plan} plan is not set`);
  return id;
}

/**
 * Copies a Stripe subscription onto its household. The household comes from the subscription's
 * metadata (set at checkout) or, failing that, from the Stripe customer id.
 */
export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
  const admin = createAdminClient();
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const householdId = sub.metadata?.household_id;

  const query = admin.from("households").update(subscriptionFields(sub));
  const { error } = householdId
    ? await query.eq("id", householdId).eq("stripe_customer_id", customerId)
    : await query.eq("stripe_customer_id", customerId);
  if (error) throw new Error(`Could not save subscription: ${error.message}`);
}
