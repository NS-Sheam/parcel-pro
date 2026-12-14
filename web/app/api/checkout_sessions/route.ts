import { NextResponse } from "next/server";
import {
  isSessionPaid,
  PaymentApiError,
  prepareCheckout,
  registerAttempt,
  settleSession,
} from "@/lib/payment-server";
import { getSessionUser } from "@/lib/session";
import { stripe } from "@/lib/stripe";

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/**
 * Starts (or resumes) Stripe Checkout for one of the signed-in customer's parcels. The
 * browser only names the parcel; the price and the payer come from the server.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return fail(401, "Please sign in as a customer to pay.");
  }

  const body = (await request.json().catch(() => null)) as { parcelId?: unknown } | null;
  const parcelId = typeof body?.parcelId === "string" ? body.parcelId : "";
  if (!/^[0-9a-f]{24}$/i.test(parcelId)) {
    return fail(400, "A valid parcel is required.");
  }

  const appUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  const successPage = `${appUrl}/dashboard/customer/success`;

  try {
    const checkout = await prepareCheckout(parcelId, user.id);

    // Resume an unfinished session so one parcel never has two payable checkouts.
    if (checkout.openSessionId) {
      const open = await stripe.checkout.sessions.retrieve(checkout.openSessionId);

      if (open.status === "open" && open.url) {
        return NextResponse.json({ url: open.url });
      }
      if (open.status === "complete") {
        if (isSessionPaid(open)) {
          await settleSession(open, "PAID");
        }
        return NextResponse.json({ url: `${successPage}?session_id=${open.id}` });
      }
      await settleSession(open, "EXPIRED");
    }

    const metadata = { userId: user.id, parcelId, trackingId: checkout.trackingId };

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: "bdt",
              unit_amount: checkout.amountPoisha,
              product_data: { name: `Parcel Delivery Charge for ${checkout.trackingId}` },
            },
            quantity: 1,
          },
        ],
        metadata,
        payment_intent_data: { metadata },
        client_reference_id: parcelId,
        customer_email: user.email || undefined,
        success_url: `${successPage}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/dashboard/customer/cancel-payment?parcel_id=${parcelId}`,
      },
      // Concurrent clicks for the same attempt receive the same session.
      { idempotencyKey: `checkout:${parcelId}:${checkout.nextAttemptNumber}:${checkout.amountPoisha}` }
    );

    if (!session.url) {
      return fail(502, "Stripe did not return a checkout page. Please try again.");
    }

    await registerAttempt({
      parcelId,
      userId: user.id,
      sessionId: session.id,
      gatewayUrl: session.url,
      amountPoisha: checkout.amountPoisha,
      attemptNumber: checkout.nextAttemptNumber,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    if (error instanceof PaymentApiError && error.status < 500 && error.status !== 401) {
      return fail(error.status, error.message);
    }
    console.error("Checkout session failed:", error instanceof Error ? error.message : error);
    return fail(502, "Payment could not be started. Please try again.");
  }
}
