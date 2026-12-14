import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, Clock } from "lucide-react";
import { DashboardLink, PaymentResult, ResultBanner } from "@/components/payment/PaymentResult";
import { buttonVariants } from "@/components/ui/button";
import { getPaymentBySession, isSessionPaid, settleSession } from "@/lib/payment-server";
import { requireRole } from "@/lib/session";
import { stripe } from "@/lib/stripe";

export const metadata: Metadata = { title: "Payment status — ParcelPro" };

// Reads the live session and payment records on every visit.
export const instant = false;

/** Asks Stripe for the real outcome and writes it to the database. */
const syncFromStripe = async (sessionId: string, userId: string): Promise<void> => {
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.userId !== userId) return;

    if (isSessionPaid(session)) {
      await settleSession(session, "PAID");
    } else if (session.status === "expired") {
      await settleSession(session, "EXPIRED");
    }
  } catch (error) {
    // The stored record below stays authoritative; the webhook or a refresh will retry.
    console.error("Payment sync failed:", error instanceof Error ? error.message : error);
  }
};

const loadPayment = async (sessionId: string, userId: string) => {
  let view = await getPaymentBySession(sessionId);

  if (view?.payment.status !== "SUCCESS") {
    await syncFromStripe(sessionId, userId);
    view = await getPaymentBySession(sessionId);
  }

  return view;
};

export default async function PaymentSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  const user = await requireRole("CUSTOMER");
  const { session_id: sessionId } = await searchParams;
  const isValidId = typeof sessionId === "string" && /^cs_[A-Za-z0-9_]+$/.test(sessionId);

  let view = null;
  let unavailable = false;
  if (isValidId) {
    try {
      view = await loadPayment(sessionId, user.id);
    } catch (error) {
      console.error("Payment lookup failed:", error instanceof Error ? error.message : error);
      unavailable = true;
    }
  }

  // A full page load re-runs the confirmation.
  const retryLink = (
    <a
      href={`/dashboard/customer/success?session_id=${sessionId}`}
      className={buttonVariants({ variant: "outline", size: "lg" })}
    >
      Check again
    </a>
  );

  if (view) {
    return (
      <div className="space-y-4">
        <PaymentResult view={view} />
        {view.payment.status === "PENDING" ? <div className="flex justify-center">{retryLink}</div> : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {unavailable ? (
        <ResultBanner
          icon={Clock}
          title="We could not load your payment"
          message="The payment service is not responding. If you were charged, it will still be recorded. Please check again shortly."
          tone="border-amber-200 bg-amber-50 text-amber-900"
        />
      ) : (
        <ResultBanner
          icon={AlertCircle}
          title="No payment found"
          message="There is no payment record for this link on your account. Check your bookings for the current payment status."
          tone="border-slate-200 bg-slate-100 text-slate-800"
        />
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        {unavailable ? retryLink : null}
        <Link href="/dashboard/customer/parcels" className={buttonVariants({ variant: "outline", size: "lg" })}>
          My bookings
        </Link>
        <DashboardLink />
      </div>
    </div>
  );
}
