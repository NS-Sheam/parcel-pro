import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { isSessionPaid, settleSession } from "@/lib/payment-server";
import { stripe } from "@/lib/stripe";

/**
 * Stripe webhook. Keeps payments correct when the customer never returns to the site.
 * Settlement is idempotent, so duplicate and out-of-order deliveries are harmless.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      await request.text(),
      request.headers.get("stripe-signature") ?? "",
      secret
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (isSessionPaid(event.data.object)) {
          await settleSession(event.data.object, "PAID");
        }
        break;
      case "checkout.session.async_payment_failed":
        await settleSession(event.data.object, "FAILED");
        break;
      case "checkout.session.expired":
        await settleSession(event.data.object, "EXPIRED");
        break;
    }
  } catch (error) {
    // A non-2xx response makes Stripe deliver the event again.
    console.error(`Webhook ${event.id} failed:`, error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
