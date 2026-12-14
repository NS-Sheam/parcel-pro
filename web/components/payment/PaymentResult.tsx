import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, LayoutDashboard, MapPin, XCircle, type LucideIcon } from "lucide-react";
import {
  canPayPrepaidParcel,
  ParcelPaymentStatusBadge,
  ParcelStatusBadge,
} from "@/components/dashboard/ParcelBadges";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PaymentView } from "@/lib/api-types";
import { formatDateTime } from "@/lib/format";
import { formatBDT, formatPoishaAsBDT, formatWeight } from "@/lib/parcel-payment-format";
import { cn } from "@/lib/utils";
import { RetryPaymentButton } from "./RetryPaymentButton";

type ResultKind = "success" | "review" | "pending" | "failed" | "cancelled" | "expired";

const RESULT_STYLES: Record<
  ResultKind,
  { title: string; message: string; label: string; icon: LucideIcon; tone: string }
> = {
  success: {
    title: "Payment successful",
    message: "Your delivery charge has been received and recorded against this booking.",
    label: "Paid",
    icon: CheckCircle2,
    tone: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  review: {
    title: "Payment received, under review",
    message: "We received this charge but it needs to be checked by our team, for example a duplicate payment or a booking that has already closed. Please contact support with the reference below.",
    label: "Under review",
    icon: AlertTriangle,
    tone: "border-amber-200 bg-amber-50 text-amber-900",
  },
  pending: {
    title: "Payment pending",
    message: "We have not received confirmation of this payment yet. Nothing is marked as paid until it is confirmed.",
    label: "Pending",
    icon: Clock,
    tone: "border-sky-200 bg-sky-50 text-sky-900",
  },
  failed: {
    title: "Payment failed",
    message: "The payment did not go through. Your booking is saved and you can pay again.",
    label: "Failed",
    icon: XCircle,
    tone: "border-rose-200 bg-rose-50 text-rose-900",
  },
  cancelled: {
    title: "Payment cancelled",
    message: "You left checkout before paying. Your booking is saved and you can pay later.",
    label: "Cancelled",
    icon: XCircle,
    tone: "border-slate-200 bg-slate-100 text-slate-800",
  },
  expired: {
    title: "Checkout expired",
    message: "This checkout session is no longer valid. Your booking is saved and you can pay again.",
    label: "Expired",
    icon: Clock,
    tone: "border-slate-200 bg-slate-100 text-slate-800",
  },
};

const getKind = ({ payment }: PaymentView): ResultKind => {
  if (payment.needsReview) return "review";
  if (payment.status === "SUCCESS") return "success";
  if (payment.status === "FAILED") return "failed";
  if (payment.status === "CANCELLED") return "cancelled";
  if (payment.status === "EXPIRED") return "expired";
  return "pending";
};

export function ResultBanner({
  icon: Icon,
  title,
  message,
  tone,
  children,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  tone: string;
  children?: ReactNode;
}) {
  return (
    <div role="status" className={cn("flex flex-col items-center rounded-2xl border px-6 py-8 text-center", tone)}>
      <Icon className="size-12" aria-hidden="true" />
      <h2 className="mt-3 text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm">{message}</p>
      {children}
    </div>
  );
}

export function DashboardLink() {
  return (
    <Link href="/dashboard/customer" className={buttonVariants({ variant: "outline", size: "lg" })}>
      <LayoutDashboard className="size-4" aria-hidden="true" />
      Back to dashboard
    </Link>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="break-all font-medium text-slate-900 sm:text-right">{children}</dd>
    </div>
  );
}

export function PaymentResult({ view }: { view: PaymentView }) {
  const { payment, parcel } = view;
  const kind = getKind(view);
  const style = RESULT_STYLES[kind];
  const canRetry =
    (kind === "failed" || kind === "cancelled" || kind === "expired") && canPayPrepaidParcel(parcel);
  const adjusted = payment.amountPoisha !== Math.round(parcel.price.total * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ResultBanner icon={style.icon} title={style.title} message={style.message} tone={style.tone}>
        <p className="mt-4 text-3xl font-bold">{formatPoishaAsBDT(payment.amountPoisha)}</p>
      </ResultBanner>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle>Payment details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-slate-100 text-sm">
              <Row label="Status">{style.label}</Row>
              <Row label={payment.status === "SUCCESS" ? "Amount paid" : "Amount"}>
                {formatPoishaAsBDT(payment.amountPoisha)}
              </Row>
              {adjusted ? (
                <Row label="Delivery charge">{formatBDT(parcel.price.total)} (card minimum applies)</Row>
              ) : null}
              <Row label="Transaction reference">
                <span className="font-mono text-xs">{payment.transactionId ?? payment._id}</span>
              </Row>
              <Row label={payment.status === "SUCCESS" ? "Payment date" : "Started on"}>
                {formatDateTime(
                  payment.status === "SUCCESS" ? (payment.completedAt ?? payment.initiatedAt) : payment.initiatedAt
                )}
              </Row>
              <Row label="Method">{payment.provider === "STRIPE" ? "Card (Stripe)" : "SSLCommerz"}</Row>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle>Booking details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-slate-100 text-sm">
              <Row label="Tracking ID">
                <span className="font-mono text-xs">{parcel.trackingId}</span>
              </Row>
              <Row label="Booked on">{formatDateTime(parcel.createdAt)}</Row>
              <Row label="Route">
                {parcel.originBranch.district} → {parcel.destinationBranch.district}
              </Row>
              <Row label="Recipient">{parcel.recipient.name}</Row>
              <Row label="Parcel">
                {parcel.description} · {formatWeight(parcel.weight)}
              </Row>
              <Row label="Shipment">
                <ParcelStatusBadge status={parcel.status} />
              </Row>
              <Row label="Booking payment">
                <ParcelPaymentStatusBadge paymentMethod={parcel.paymentMethod} paymentStatus={parcel.paymentStatus} />
              </Row>
            </dl>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-center">
        {canRetry ? <RetryPaymentButton parcelId={parcel._id} /> : null}
        <Link
          href={`/dashboard/customer/track?trackingId=${parcel.trackingId}`}
          className={cn(
            buttonVariants({ variant: canRetry ? "outline" : "default", size: "lg" }),
            !canRetry && "bg-emerald-600 text-white hover:bg-emerald-700"
          )}
        >
          <MapPin className="size-4" aria-hidden="true" />
          Track parcel
        </Link>
        <DashboardLink />
      </div>
    </div>
  );
}
