"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  formatParcelStatusLabel,
  ParcelPaymentStatusBadge,
  ParcelStatusBadge,
} from "@/components/dashboard/ParcelBadges";
import { StatusUpdateDialog } from "@/components/operator/StatusUpdateDialog";
import { TrackingTimeline } from "@/components/tracking/TrackingTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api";
import type { OperatorParcelDetail, ParcelBranchRef } from "@/lib/api-types";
import { formatDateTime, formatPhone } from "@/lib/format";
import { formatPoishaAsBDT, formatWeight } from "@/lib/parcel-payment-format";

export default function OperatorParcelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<OperatorParcelDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest<OperatorParcelDetail>(`/operator/parcels/${id}`)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ApiError ? err.message : "Unable to load this parcel.");
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const backLink = (
    <Link
      href="/dashboard/operator/parcels"
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Back to branch parcels
    </Link>
  );

  // Never show a previous parcel while the next one loads.
  const current = detail?.parcel._id === id ? detail : null;

  if (error || !current) {
    return (
      <div>
        {backLink}
        {error ? (
          <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : (
          <LoadingState label="Loading parcel..." />
        )}
      </div>
    );
  }

  const { parcel, actions, history } = current;
  const role = current.isOriginBranch ? "origin" : "destination";

  return (
    <div>
      {backLink}
      <PageHeader
        title={parcel.trackingId}
        description={`You are the ${role} branch · booked ${formatDateTime(parcel.createdAt)}`}
        actions={
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Refresh
            </Button>
            {actions.length > 0 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setSuccess(null);
                  setIsDialogOpen(true);
                }}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Update status
              </Button>
            ) : null}
          </>
        }
      />

      {success ? (
        <p
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          {success}
        </p>
      ) : null}

      {current.blockedReason ? (
        <p className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {current.blockedReason}
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <ParcelStatusBadge status={parcel.status} />
        <ParcelPaymentStatusBadge paymentMethod={parcel.paymentMethod} paymentStatus={parcel.paymentStatus} />
        {actions.length === 0 && !current.blockedReason ? <span>No status action is available to your branch.</span> : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Route and parcel</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 pt-4 text-sm sm:grid-cols-2">
              <Detail label="Origin branch" value={branchLabel(parcel.originBranch)} />
              <Detail label="Destination branch" value={branchLabel(parcel.destinationBranch)} />
              <Detail
                label="Currently at"
                value={parcel.currentBranch ? branchLabel(parcel.currentBranch) : "Not at a branch"}
              />
              <Detail label="Last updated" value={formatDateTime(parcel.updatedAt)} />
              <Detail label="Contents" value={`${parcel.description} · ${formatWeight(parcel.weight)}`} />
              <Detail label="Delivery attempts" value={`${parcel.deliveryAttempts} of 3`} />
              {parcel.paymentMethod === "COD" ? (
                <Detail label="Cash to collect" value={formatPoishaAsBDT(parcel.codAmount)} />
              ) : null}
            </CardContent>
          </Card>

          <div className="grid gap-6 sm:grid-cols-2">
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle>Sender</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-sm">
                <Detail label="Name" value={parcel.customer?.name ?? "Not available"} />
                <Detail label="Phone" value={formatPhone(parcel.customer?.phone)} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle>Recipient</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-sm">
                <Detail label="Name" value={parcel.recipient.name} />
                <Detail label="Phone" value={formatPhone(parcel.recipient.phone)} />
                <Detail
                  label="Address"
                  value={[parcel.recipient.address, parcel.recipient.area, parcel.recipient.district]
                    .filter(Boolean)
                    .join(", ")}
                />
                {parcel.deliveryConfirmation?.receiverName ? (
                  <Detail label="Received by" value={parcel.deliveryConfirmation.receiverName} />
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>

        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle>Tracking history</CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <TrackingTimeline history={history} />
          </CardContent>
        </Card>
      </div>

      {isDialogOpen && actions.length > 0 ? (
        <StatusUpdateDialog
          detail={current}
          onClose={() => setIsDialogOpen(false)}
          onStale={() => setReloadKey((k) => k + 1)}
          onUpdated={(updated) => {
            setDetail(updated);
            setIsDialogOpen(false);
            setSuccess(`Status updated to ${formatParcelStatusLabel(updated.parcel.status)}.`);
          }}
        />
      ) : null}
    </div>
  );
}

const branchLabel = (branch: ParcelBranchRef) => `${branch.name} (${branch.branchCode}), ${branch.district}`;

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 break-words text-slate-800">{value}</p>
    </div>
  );
}
