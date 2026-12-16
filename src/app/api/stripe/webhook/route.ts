import { NextResponse, type NextRequest } from "next/server";
import { stripe, syncSubscription } from "@/lib/stripe";

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

/**
 * Verifies the signature and returns the event type and the id of the object it's about.
 * Works with both payload styles of a Stripe event destination: "snapshot" (the full object)
 * and "thin" (only a reference, with the type prefixed "v1.").
 */
async function readEvent(body: string, signature: string, secret: string) {
  let thin = false;
  try {
    thin = JSON.parse(body)?.object === "v2.core.event";
  } catch {
    // Not JSON: verification below fails.
  }
  if (thin) {
    const n = (await stripe().parseEventNotificationAsync(body, signature, secret)) as unknown as {
      type: string;
      related_object?: { id?: string } | null;
    };
    return { type: n.type.replace(/^v1\./, ""), objectId: n.related_object?.id ?? null };
  }
  const event = await stripe().webhooks.constructEventAsync(body, signature, secret);
  const obj = event.data.object as { id?: string };
  return { type: event.type as string, objectId: obj.id ?? null };
}

// Stripe calls this when a subscription starts, changes, renews, fails or ends.
// Nothing is trusted from the payload beyond the object id: the latest state is always
// re-read from Stripe, so events arriving late or out of order still save the right thing.
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Not configured" }, { status: 400 });

  let event: { type: string; objectId: string | null };
  try {
    event = await readEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed" && event.objectId) {
      const session = await stripe().checkout.sessions.retrieve(event.objectId);
      if (session.mode === "subscription" && session.subscription) {
        const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
        await syncSubscription(await stripe().subscriptions.retrieve(id));
      }
    } else if (SUBSCRIPTION_EVENTS.has(event.type) && event.objectId) {
      await syncSubscription(await stripe().subscriptions.retrieve(event.objectId));
    }
  } catch (e) {
    console.error("Stripe webhook failed", event.type, e);
    // A 500 makes Stripe retry later.
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
