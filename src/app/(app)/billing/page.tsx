import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { accessFor, formatDate, PLANS } from "@/lib/billing";
import { billingConfigured, stripe, syncSubscription } from "@/lib/stripe";
import BillingActions from "./BillingActions";
import { LegalLinks } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Your plan" };

export default async function BillingPage({ searchParams }: PageProps<"/billing">) {
  const { household } = await requireHousehold();
  const { session_id, success } = await searchParams;

  // Back from Stripe Checkout: save the new subscription now rather than waiting for the webhook.
  if (typeof session_id === "string" && session_id.startsWith("cs_") && billingConfigured()) {
    let ok = false;
    try {
      const session = await stripe().checkout.sessions.retrieve(session_id, { expand: ["subscription"] });
      const sub = session.subscription;
      if (session.client_reference_id === household.id && sub && typeof sub !== "string") {
        await syncSubscription(sub);
        ok = true;
      }
    } catch (e) {
      console.error("Checkout sync failed", e);
    }
    redirect(ok ? "/billing?success=1" : "/billing");
  }

  const access = accessFor(household);
  const configured = billingConfigured();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/" className="text-sm text-accent">← Home</Link>
        <h1 className="mt-1 text-2xl font-bold">Your plan</h1>
      </div>

      {success === "1" && access.kind === "subscribed" && (
        <p role="status" className="card !border-sage bg-sage/10 font-medium">
          Thanks for subscribing! You’re all set.
        </p>
      )}

      <section className="card flex flex-col gap-1" aria-label="Current plan">
        <Status access={access} householdName={household.name} />
      </section>

      {access.kind === "subscribed" ? (
        <BillingActions mode="manage" />
      ) : access.kind === "founder" ? null : configured ? (
        <section className="flex flex-col gap-3" aria-labelledby="choose">
          <h2 id="choose" className="font-semibold">Choose a plan</h2>
          <BillingActions mode="choose" trial={access.kind === "trial"} />
          <p className="text-sm text-slate">
            One plan covers everyone in “{household.name}”. Your plan renews automatically until you cancel, which
            you can do anytime from this page. By subscribing you agree to the{" "}
            <Link href="/terms" className="underline">Terms</Link>, including the{" "}
            <Link href="/terms#refunds" className="underline">refund policy</Link>.
          </p>
        </section>
      ) : (
        <p className="text-sm text-slate">Paid plans are coming soon.</p>
      )}

      <LegalLinks className="mt-4" />
    </div>
  );
}

function Status({ access, householdName }: { access: ReturnType<typeof accessFor>; householdName: string }) {
  switch (access.kind) {
    case "founder":
      return (
        <>
          <p className="font-display text-lg font-semibold">Founding household 🎉</p>
          <p className="text-sm text-slate">“{householdName}” is free for good. Thanks for being here from the start.</p>
        </>
      );
    case "legacy":
      return (
        <>
          <p className="font-display text-lg font-semibold">Early access</p>
          <p className="text-sm text-slate">You joined before paid plans, so there’s nothing to pay right now.</p>
        </>
      );
    case "trial":
      return (
        <>
          <p className="font-display text-lg font-semibold">Free trial</p>
          <p className="text-sm text-slate" suppressHydrationWarning>
            {access.daysLeft === 1 ? "Last day" : `${access.daysLeft} days left`} (ends {formatDate(access.endsAt)}).
            Subscribe now and you won’t be charged until it ends.
          </p>
        </>
      );
    case "expired":
      return (
        <>
          <p className="font-display text-lg font-semibold">{access.lapsed ? "Your plan has ended" : "Your free trial has ended"}</p>
          <p className="text-sm text-slate">
            Your recipes, plans and lists are all still here. Subscribe to keep using the app.
          </p>
        </>
      );
    case "subscribed": {
      const plan = access.plan ? PLANS[access.plan] : null;
      return (
        <>
          <p className="font-display text-lg font-semibold">
            {plan ? `${plan.label} plan` : "Subscribed"}
            {plan && <span className="font-sans text-base font-normal text-slate"> · {plan.price}/{plan.per}</span>}
          </p>
          {access.status === "past_due" ? (
            <p className="text-sm font-medium text-danger">Your last payment didn’t go through. Update your card below.</p>
          ) : access.periodEnd ? (
            <p className="text-sm text-slate">
              {access.canceling
                ? `Cancelled. You have access until ${formatDate(access.periodEnd)}.`
                : access.status === "trialing"
                  ? `Free until ${formatDate(access.periodEnd)}, then renews automatically.`
                  : `Renews ${formatDate(access.periodEnd)}.`}
            </p>
          ) : null}
        </>
      );
    }
  }
}
