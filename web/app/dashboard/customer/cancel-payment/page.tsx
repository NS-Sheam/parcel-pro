import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Info } from "lucide-react";
import { DashboardLink, PaymentResult, ResultBanner } from "@/components/payment/PaymentResult";
import { buttonVariants } from "@/components/ui/button";
import type { PaymentView } from "@/lib/api-types";
import {
  getPaymentBySession,
  isSessionPaid,
  PaymentApiError,
  prepareCheckout,
  settleSession,
} from "@/lib/payment-server";
import { requireRole } from "@/lib/session";
import { stripe } from "@/lib/stripe";

export const metadata: Metadata = { title: "Payment cancelled — ParcelPro" };

export const instant = false;

export default async function CancelPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ parcel_id?: string | string[] }>;
}) {
  const user = await requireRole("CUSTOMER");
  const { parcel_id: parcelId } = await searchParams;

  let view: PaymentView | null = null;
  let paidSessionId: string | null = null;
  let message = "You left checkout. Check your bookings for the current payment status.";

  if (typeof parcelId === "string" && /^[0-9a-f]{24}$/i.test(parcelId)) {
    try {
      const { openSessionId } = await prepareCheckout(parcelId, user.id);

      if (openSessionId) {
        let session = await stripe.checkout.sessions.retrieve(openSessionId);

        // Close the session so it cannot be paid later from another tab.
        if (session.status === "open") {
          session = await stripe.checkout.sessions.expire(openSessionId);
        }

        if (isSessionPaid(session)) {
          await settleSession(session, "PAID");
          paidSessionId = session.id;
        } else if (session.status === "expired") {
          await settleSession(session, "CANCELLED");
          view = await getPaymentBySession(session.id);
        }
      }
    } catch (error) {
      if (error instanceof PaymentApiError && error.status === 409) {
        message = `${error.message}.`;
      } else {
        console.error("Cancellation failed:", error instanceof Error ? error.message : error);
        message = "We could not update this payment right now. Check your bookings for the current status.";
      }
    }
  }

  if (paidSessionId) {
    redirect(`/dashboard/customer/success?session_id=${paidSessionId}`);
  }

  if (view) {
    return <PaymentResult view={view} />;
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <ResultBanner
        icon={Info}
        title="Checkout closed"
        message={message}
        tone="border-slate-200 bg-slate-100 text-slate-800"
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href="/dashboard/customer/parcels" className={buttonVariants({ variant: "outline", size: "lg" })}>
          My bookings
        </Link>
        <DashboardLink />
      </div>
    </div>
  );
}
