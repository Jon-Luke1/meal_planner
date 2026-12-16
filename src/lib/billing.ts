import type Stripe from "stripe";

export type Plan = "monthly" | "yearly";

export const PLANS: Record<Plan, { label: string; price: string; per: string; note?: string }> = {
  monthly: { label: "Monthly", price: "$3.99", per: "month" },
  yearly: { label: "Yearly", price: "$29", per: "year", note: "Save 39%" },
};

export type BillingFields = {
  is_founder?: boolean | null;
  trial_ends_at?: string | null;
  subscription_status?: string | null;
  subscription_plan?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean | null;
};

export type Access =
  | { kind: "founder" }
  | { kind: "subscribed"; status: string; plan: Plan | null; periodEnd: string | null; canceling: boolean }
  | { kind: "trial"; endsAt: string; daysLeft: number }
  | { kind: "legacy" }
  | { kind: "expired"; lapsed: boolean };

// Stripe statuses that still get full access. past_due keeps access while Stripe retries the card.
const PAID = new Set(["active", "trialing", "past_due"]);

export function accessFor(h: BillingFields, now = Date.now()): Access {
  if (h.is_founder) return { kind: "founder" };
  if (h.subscription_status && PAID.has(h.subscription_status)) {
    return {
      kind: "subscribed",
      status: h.subscription_status,
      plan: h.subscription_plan === "monthly" || h.subscription_plan === "yearly" ? h.subscription_plan : null,
      periodEnd: h.current_period_end ?? null,
      canceling: !!h.cancel_at_period_end,
    };
  }
  // Households from before trials existed have no end date.
  if (!h.trial_ends_at) return h.subscription_status ? { kind: "expired", lapsed: true } : { kind: "legacy" };
  const ms = new Date(h.trial_ends_at).getTime() - now;
  if (ms > 0) return { kind: "trial", endsAt: h.trial_ends_at, daysLeft: Math.ceil(ms / 86_400_000) };
  return { kind: "expired", lapsed: !!h.subscription_status };
}

/** Whether to nudge the household to subscribe (soft enforcement: nothing is locked). */
export function needsSubscription(a: Access): boolean {
  return a.kind === "expired";
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** The household fields to store for a Stripe subscription. */
export function subscriptionFields(sub: Stripe.Subscription) {
  const item = sub.items?.data?.[0];
  // Newer API versions keep the period on the item; older ones on the subscription.
  const end =
    item?.current_period_end ??
    (sub as unknown as { current_period_end?: number }).current_period_end ??
    null;
  const interval = item?.price?.recurring?.interval;
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired";
  return {
    subscription_id: ended ? null : sub.id,
    subscription_status: sub.status,
    subscription_plan: interval === "year" ? "yearly" : interval === "month" ? "monthly" : null,
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end || !!sub.cancel_at,
  };
}
