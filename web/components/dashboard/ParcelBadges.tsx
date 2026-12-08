import { Badge } from "@/components/ui/badge";
import type {
  ParcelPaymentMethod,
  ParcelPaymentStatus,
  ParcelStatus,
} from "@/lib/api-types";
import { cn } from "@/lib/utils";

const PARCEL_STATUS_STYLES: Record<ParcelStatus, string> = {
  BOOKED: "border-sky-200 bg-sky-50 text-sky-700",
  RECEIVED_AT_ORIGIN: "border-indigo-200 bg-indigo-50 text-indigo-700",
  IN_TRANSIT: "border-amber-200 bg-amber-50 text-amber-700",
  RECEIVED_AT_DESTINATION: "border-cyan-200 bg-cyan-50 text-cyan-700",
  OUT_FOR_DELIVERY: "border-violet-200 bg-violet-50 text-violet-700",
  DELIVERY_FAILED: "border-orange-200 bg-orange-50 text-orange-700",
  DELIVERED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  RETURN_TO_SENDER: "border-rose-200 bg-rose-50 text-rose-700",
  CANCELLED: "border-slate-200 bg-slate-100 text-slate-600",
};

const PARCEL_STATUS_LABELS: Record<ParcelStatus, string> = {
  BOOKED: "Booked",
  RECEIVED_AT_ORIGIN: "At Origin Hub",
  IN_TRANSIT: "In Transit",
  RECEIVED_AT_DESTINATION: "At Destination Hub",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERY_FAILED: "Delivery Failed",
  DELIVERED: "Delivered",
  RETURN_TO_SENDER: "Returned to Sender",
  CANCELLED: "Cancelled",
};

const PAYMENT_STATUS_STYLES: Record<ParcelPaymentStatus, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-700",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
  FAILED: "border-rose-200 bg-rose-50 text-rose-700",
  REFUNDED: "border-slate-200 bg-slate-100 text-slate-700",
  NOT_REQUIRED: "border-slate-200 bg-slate-50 text-slate-600",
};

const PAYMENT_STATUS_LABELS: Record<ParcelPaymentStatus, string> = {
  PENDING: "Unpaid",
  PAID: "Paid",
  FAILED: "Payment Failed",
  REFUNDED: "Refunded",
  NOT_REQUIRED: "Not Required",
};

export function ParcelStatusBadge({ status }: { status: ParcelStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", PARCEL_STATUS_STYLES[status])}
    >
      {PARCEL_STATUS_LABELS[status]}
    </Badge>
  );
}

export function ParcelPaymentStatusBadge({
  paymentMethod,
  paymentStatus,
}: {
  paymentMethod: ParcelPaymentMethod;
  paymentStatus: ParcelPaymentStatus;
}) {
  const label =
    paymentMethod === "COD" && paymentStatus === "PENDING"
      ? "Collect on Delivery"
      : PAYMENT_STATUS_LABELS[paymentStatus];

  return (
    <Badge
      variant="outline"
      className={cn("font-medium", PAYMENT_STATUS_STYLES[paymentStatus])}
    >
      {label}
    </Badge>
  );
}

export function canPayPrepaidParcel(parcel: {
  paymentMethod: ParcelPaymentMethod;
  paymentStatus: ParcelPaymentStatus;
  status: ParcelStatus;
}): boolean {
  if (parcel.paymentMethod !== "PREPAID") return false;
  if (parcel.paymentStatus !== "PENDING" && parcel.paymentStatus !== "FAILED") {
    return false;
  }
  return (
    parcel.status !== "CANCELLED" &&
    parcel.status !== "DELIVERED" &&
    parcel.status !== "RETURN_TO_SENDER"
  );
}

export function formatParcelStatusLabel(status: ParcelStatus): string {
  return PARCEL_STATUS_LABELS[status];
}
