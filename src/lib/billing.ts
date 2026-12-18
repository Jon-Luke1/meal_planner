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
  /** Extra free recipe spots from friends (see REFERRAL_BONUS). */
  bonus_recipes?: number | null;
};

/** Free households can save this many recipes. Keep in step with enforce_recipe_limit() in SQL. */
export const FREE_RECIPE_LIMIT = 10;
/** Spots both households get when a friend signs up from a share link, for up to REFERRAL_MAX friends.
 *  Keep in step with refresh_bonus_recipes() in SQL. */
export const REFERRAL_BONUS = 5;
export const REFERRAL_MAX = 5;

/** How many recipes this household can save on the Free plan: the base plus its friend bonus. */
export const recipeLimit = (h: BillingFields) => FREE_RECIPE_LIMIT + Math.max(0, h.bonus_recipes ?? 0);

export type Access =
  | { kind: "founder" }
  | { kind: "subscribed"; status: string; plan: Plan | null; periodEnd: string | null; canceling: boolean }
  /** Unlimited for a while from a 3-month gift (stored in trial_ends_at). */
  | { kind: "gift"; endsAt: string; daysLeft: number }
  /** The Free plan: everything, with up to FREE_RECIPE_LIMIT recipes. `lapsed`: had a paid plan before. */
  | { kind: "free"; lapsed: boolean };

// Stripe statuses that still get full access. past_due keeps access while Stripe retries the card.
const PAID = new Set(["active", "trialing", "past_due"]);

/** Keep in step with household_is_unlimited() in SQL. */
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
  const ms = h.trial_ends_at ? new Date(h.trial_ends_at).getTime() - now : 0;
  if (h.trial_ends_at && ms > 0) return { kind: "gift", endsAt: h.trial_ends_at, daysLeft: Math.ceil(ms / 86_400_000) };
  return { kind: "free", lapsed: !!h.subscription_status };
}

/** Whether the household can save more than FREE_RECIPE_LIMIT recipes. */
export const unlimited = (a: Access) => a.kind !== "free";

/** The database refuses a new recipe past the free limit with this error. */
export const isRecipeLimitError = (message: string | null | undefined) => /recipe_limit/.test(message ?? "");

export const RECIPE_LIMIT_MESSAGE =
  "Your recipe box is full. Go Unlimited to keep adding, share the app with a friend for 5 more spots, or delete a recipe to make room.";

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
