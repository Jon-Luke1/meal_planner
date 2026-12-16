import type Stripe from "stripe";
import { NextResponse, type NextRequest } from "next/server";
import { stripe, syncSubscription } from "@/lib/stripe";

// Stripe calls this when a subscription starts, changes, renews, fails or ends.
// Each event is verified with the webhook signing secret before anything is saved.
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Not configured" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode === "subscription" && session.subscription) {
          const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
          await syncSubscription(await stripe().subscriptions.retrieve(id));
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        // Re-read so events that arrive out of order still save the latest state.
        await syncSubscription(await stripe().subscriptions.retrieve(event.data.object.id));
        break;
    }
  } catch (e) {
    console.error("Stripe webhook failed", event.type, e);
    // A 500 makes Stripe retry later.
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
