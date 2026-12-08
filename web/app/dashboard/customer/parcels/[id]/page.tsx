"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  MapPin,
  Package,
  RefreshCw,
  Truck,
  User,
  X,
} from "lucide-react";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  canPayPrepaidParcel,
  formatParcelStatusLabel,
  ParcelPaymentStatusBadge,
  ParcelStatusBadge,
} from "@/components/dashboard/ParcelBadges";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api";
import type { CustomerParcel, ParcelStatus } from "@/lib/api-types";
import { formatDateTime, formatPhone } from "@/lib/format";
import {
  formatBDT,
  formatPoishaAsBDT,
  formatWeight,
  initiateParcelPayment,
} from "@/lib/parcel-payment";
import { cn } from "@/lib/utils";

const PROGRESS_STEPS: Array<{
  status: ParcelStatus;
  label: string;
  hint: string;
}> = [
  {
    status: "BOOKED",
    label: "Booked",
    hint: "Booking registered in system",
  },
  {
    status: "RECEIVED_AT_ORIGIN",
    label: "Origin Hub",
    hint: "Checked in at origin branch",
  },
  {
    status: "IN_TRANSIT",
    label: "In Transit",
    hint: "Moving between hubs",
  },
  {
    status: "RECEIVED_AT_DESTINATION",
    label: "Destination Hub",
    hint: "Arrived at destination branch",
  },
  {
    status: "OUT_FOR_DELIVERY",
    label: "Out for Delivery",
    hint: "Dispatched to recipient",
  },
  {
    status: "DELIVERED",
    label: "Delivered",
    hint: "Received by recipient",
  },
];

function getStepIndex(status: ParcelStatus): number {
  if (status === "DELIVERY_FAILED" || status === "RETURN_TO_SENDER") {
    return 4;
  }
  return PROGRESS_STEPS.findIndex((step) => step.status === status);
}

export default function CustomerParcelTrackingPage() {
  const params = useParams<{ id: string }>();
  const parcelId = typeof params?.id === "string" ? params.id : "";

  const [parcel, setParcel] = useState<CustomerParcel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);

  const [isPaying, setIsPaying] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!parcelId) return;
    let active = true;

    async function loadParcel() {
      setIsLoading(true);
      setError(null);

      try {
        const data = await apiRequest<CustomerParcel>(`/parcels/${parcelId}`);
        if (!active) return;
        setParcel(data);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load parcel tracking details."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadParcel();

    return () => {
      active = false;
    };
  }, [parcelId, reloadKey]);

  const handleCopyTrackingId = async () => {
    if (!parcel) return;
    try {
      await navigator.clipboard.writeText(parcel.trackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in non-secure context; ignore silently.
    }
  };

  const handlePay = async () => {
    if (!parcel) return;
    setIsPaying(true);
    setPaymentNotice(null);

    const result = await initiateParcelPayment(parcel._id);
    if (!result.redirected) {
      setIsPaying(false);
      setPaymentNotice(result.message);
    }
  };

  if (isLoading) {
    return <LoadingState label="Loading parcel tracking details..." />;
  }

  if (error || !parcel) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/customer/parcels"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to My Bookings
        </Link>
        <ErrorState
          message={error ?? "Parcel not found."}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      </div>
    );
  }

  const showPay = canPayPrepaidParcel(parcel);
  const activeStepIndex = getStepIndex(parcel.status);
  const isCancelled = parcel.status === "CANCELLED";
  const isFailedOrReturned =
    parcel.status === "DELIVERY_FAILED" ||
    parcel.status === "RETURN_TO_SENDER";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/customer/parcels"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to My Bookings
        </Link>

        <PageHeader
          title={`Track Parcel ${parcel.trackingId}`}
          description={`Booked on ${formatDateTime(parcel.createdAt)} · Last updated ${formatDateTime(parcel.updatedAt)}`}
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyTrackingId}
              >
                {copied ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {copied ? "Copied" : "Copy ID"}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Refresh
              </Button>

              {showPay ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={isPaying}
                  onClick={handlePay}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <CreditCard className="size-3.5" aria-hidden="true" />
                  {isPaying
                    ? "Starting..."
                    : `Pay ${formatBDT(parcel.price?.total ?? 0)}`}
                </Button>
              ) : null}
            </>
          }
        />
      </div>

      {paymentNotice ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Payment notice</p>
              <p className="mt-0.5 text-amber-800">{paymentNotice}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setPaymentNotice(null)}
            aria-label="Dismiss payment notice"
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : null}

      {/* Live Status & Progress */}
      <Card>
        <CardHeader className="border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Truck className="size-4 text-emerald-600" aria-hidden="true" />
                Shipment Status
              </CardTitle>
              <CardDescription className="mt-1">
                Current state: {formatParcelStatusLabel(parcel.status)}
                {parcel.currentBranch
                  ? ` · Currently at ${parcel.currentBranch.name} (${parcel.currentBranch.branchCode})`
                  : ""}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ParcelStatusBadge status={parcel.status} />
              <ParcelPaymentStatusBadge
                paymentMethod={parcel.paymentMethod}
                paymentStatus={parcel.paymentStatus}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          {isCancelled ? (
            <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-slate-500" />
              <div>
                <p className="font-semibold text-slate-900">
                  This booking was cancelled
                </p>
                {parcel.cancellation?.reason ? (
                  <p className="mt-1">Reason: {parcel.cancellation.reason}</p>
                ) : null}
                {parcel.cancellation?.cancelledAt ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Cancelled on {formatDateTime(parcel.cancellation.cancelledAt)}
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {isFailedOrReturned ? (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">
                      {parcel.status === "DELIVERY_FAILED"
                        ? `Delivery attempt failed (${parcel.deliveryAttempts} ${parcel.deliveryAttempts === 1 ? "attempt" : "attempts"})`
                        : "Parcel is being returned to sender"}
                    </p>
                    {parcel.lastDeliveryFailureReason ? (
                      <p className="mt-1 text-amber-800">
                        Reason: {parcel.lastDeliveryFailureReason}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {parcel.deliveryConfirmation?.confirmedAt ? (
                <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold">
                      Delivered{" "}
                      {parcel.deliveryConfirmation.receiverName
                        ? `to ${parcel.deliveryConfirmation.receiverName}`
                        : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      Confirmed on{" "}
                      {formatDateTime(parcel.deliveryConfirmation.confirmedAt)}
                    </p>
                  </div>
                </div>
              ) : null}

              <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {PROGRESS_STEPS.map((step, index) => {
                  const isCompleted =
                    activeStepIndex > index ||
                    (parcel.status === "DELIVERED" && index === 5);
                  const isCurrent =
                    activeStepIndex === index &&
                    parcel.status !== "DELIVERED" &&
                    !isFailedOrReturned;

                  return (
                    <li
                      key={step.status}
                      className={cn(
                        "rounded-lg border p-3 transition-colors",
                        isCompleted &&
                          "border-emerald-200 bg-emerald-50/70 text-emerald-950",
                        isCurrent &&
                          "border-sky-300 bg-sky-50 text-sky-950 ring-1 ring-sky-200",
                        !isCompleted &&
                          !isCurrent &&
                          "border-slate-200 bg-slate-50/50 text-slate-500"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                          Step {index + 1}
                        </span>
                        {isCompleted ? (
                          <CheckCircle2 className="size-4 text-emerald-600" />
                        ) : isCurrent ? (
                          <Clock className="size-4 text-sky-600" />
                        ) : (
                          <span className="size-2 rounded-full bg-slate-300" />
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold">
                        {step.label}
                      </p>
                      <p className="mt-0.5 text-xs opacity-80">{step.hint}</p>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Details Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Route */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="size-4 text-slate-600" aria-hidden="true" />
              Branch Route
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4 text-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Origin Branch
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {parcel.originBranch?.name ?? "—"}
              </p>
              <p className="text-xs text-slate-500">
                {parcel.originBranch?.branchCode}
                {parcel.originBranch?.district
                  ? ` · ${parcel.originBranch.district}`
                  : ""}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Current Hub
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {parcel.currentBranch?.name ?? "Awaiting check-in"}
              </p>
              {parcel.currentBranch ? (
                <p className="text-xs text-slate-500">
                  {parcel.currentBranch.branchCode}
                  {parcel.currentBranch.district
                    ? ` · ${parcel.currentBranch.district}`
                    : ""}
                </p>
              ) : null}
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Destination Branch
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {parcel.destinationBranch?.name ?? "—"}
              </p>
              <p className="text-xs text-slate-500">
                {parcel.destinationBranch?.branchCode}
                {parcel.destinationBranch?.district
                  ? ` · ${parcel.destinationBranch.district}`
                  : ""}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Recipient */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <User className="size-4 text-slate-600" aria-hidden="true" />
              Recipient Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Name
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {parcel.recipient.name}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Phone
              </p>
              <p className="mt-0.5 text-slate-800">
                {formatPhone(parcel.recipient.phone)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Delivery Address
              </p>
              <p className="mt-0.5 flex items-start gap-1.5 text-slate-700">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
                <span>
                  {parcel.recipient.address}
                  {parcel.recipient.area ? `, ${parcel.recipient.area}` : ""}
                  {`, ${parcel.recipient.district}`}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Parcel & Payment Summary */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <Package className="size-4 text-slate-600" aria-hidden="true" />
              Parcel & Payment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Description
              </p>
              <p className="mt-0.5 text-slate-800">{parcel.description}</p>
            </div>

            <div className="flex justify-between gap-2 text-slate-700">
              <span>Weight</span>
              <span className="font-medium">{formatWeight(parcel.weight)}</span>
            </div>

            {parcel.dimensions &&
            (parcel.dimensions.length ||
              parcel.dimensions.width ||
              parcel.dimensions.height) ? (
              <div className="flex justify-between gap-2 text-slate-700">
                <span>Dimensions (L × W × H)</span>
                <span className="font-medium">
                  {parcel.dimensions.length ?? 0} ×{" "}
                  {parcel.dimensions.width ?? 0} ×{" "}
                  {parcel.dimensions.height ?? 0} cm
                </span>
              </div>
            ) : null}

            <div className="border-t border-slate-100 pt-3">
              <div className="flex justify-between gap-2 text-slate-700">
                <span>Payment Method</span>
                <span className="font-semibold">{parcel.paymentMethod}</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-slate-700">Payment Status</span>
                <ParcelPaymentStatusBadge
                  paymentMethod={parcel.paymentMethod}
                  paymentStatus={parcel.paymentStatus}
                />
              </div>
              <div className="mt-2 flex justify-between gap-2 text-slate-700">
                <span>Delivery Charge</span>
                <span className="font-medium">
                  {formatBDT(parcel.price?.deliveryCharge ?? 0)}
                </span>
              </div>
              {parcel.paymentMethod === "COD" ? (
                <div className="mt-2 flex justify-between gap-2 text-slate-700">
                  <span>COD Amount</span>
                  <span className="font-semibold text-slate-900">
                    {formatPoishaAsBDT(parcel.codAmount)}
                  </span>
                </div>
              ) : null}
              <div className="mt-2 flex justify-between gap-2 border-t border-slate-100 pt-2 text-base font-semibold text-slate-900">
                <span>Total Charge</span>
                <span>{formatBDT(parcel.price?.total ?? 0)}</span>
              </div>
            </div>

            {showPay ? (
              <Button
                type="button"
                disabled={isPaying}
                onClick={handlePay}
                className="mt-2 w-full bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <CreditCard className="size-4" aria-hidden="true" />
                {isPaying
                  ? "Initiating payment..."
                  : `Pay ${formatBDT(parcel.price?.total ?? 0)} Now`}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
