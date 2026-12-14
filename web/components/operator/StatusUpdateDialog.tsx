"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { formatParcelStatusLabel } from "@/components/dashboard/ParcelBadges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiRequest } from "@/lib/api";
import type { OperatorParcelDetail, ParcelStatus } from "@/lib/api-types";
import { formatPoishaAsBDT } from "@/lib/parcel-payment-format";
import { cn } from "@/lib/utils";

const ACTION_LABELS: Partial<Record<ParcelStatus, string>> = {
  RECEIVED_AT_ORIGIN: "Receive at origin",
  IN_TRANSIT: "Dispatch to destination",
  RECEIVED_AT_DESTINATION: "Receive at destination",
  OUT_FOR_DELIVERY: "Send out for delivery",
  DELIVERY_FAILED: "Record failed delivery",
  DELIVERED: "Mark as delivered",
  RETURN_TO_SENDER: "Return to sender",
};

interface Props {
  detail: OperatorParcelDetail;
  onClose: () => void;
  onUpdated: (detail: OperatorParcelDetail) => void;
  /** The parcel changed or is no longer ours; the page should reload it. */
  onStale: () => void;
}

export function StatusUpdateDialog({ detail, onClose, onUpdated, onStale }: Props) {
  const { parcel, actions } = detail;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<ParcelStatus | null>(actions.length === 1 ? actions[0] : null);
  const [reason, setReason] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const isLastAttempt = status === "DELIVERY_FAILED" && parcel.deliveryAttempts >= 2;
  const isIncomplete =
    !status ||
    (status === "DELIVERY_FAILED" && reason.trim().length < 3) ||
    (status === "DELIVERED" && receiverName.trim().length < 2);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isIncomplete) return;
    setIsSaving(true);
    setError(null);

    try {
      const updated = await apiRequest<OperatorParcelDetail>(`/operator/parcels/${parcel._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          ...(status === "DELIVERY_FAILED" ? { reason: reason.trim() } : {}),
          ...(status === "DELIVERED" ? { receiverName: receiverName.trim() } : {}),
        }),
      });
      onUpdated(updated);
    } catch (err) {
      setIsSaving(false);
      setError(err instanceof ApiError ? err.message : "The status could not be updated.");
      if (err instanceof ApiError && [400, 403, 404, 409].includes(err.status)) onStale();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="status-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/40"
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <div>
          <h2 id="status-dialog-title" className="text-lg font-semibold text-slate-900">
            Update status
          </h2>
          <p className="mt-0.5 break-all text-sm text-slate-500">
            {parcel.trackingId} · currently {formatParcelStatusLabel(parcel.status)}
          </p>
        </div>

        <fieldset className="space-y-2" disabled={isSaving}>
          <legend className="sr-only">New status</legend>
          {actions.map((action) => (
            <label
              key={action}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm font-medium",
                status === action ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-slate-200"
              )}
            >
              <input
                type="radio"
                name="status"
                value={action}
                checked={status === action}
                onChange={() => {
                  setStatus(action);
                  setError(null);
                }}
                className="accent-emerald-600"
              />
              {ACTION_LABELS[action] ?? formatParcelStatusLabel(action)}
            </label>
          ))}
        </fieldset>

        {status === "DELIVERY_FAILED" ? (
          <div className="space-y-1.5">
            <Label htmlFor="failure-reason">Failure reason (required)</Label>
            <Textarea
              id="failure-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              required
              placeholder="e.g. Recipient was not at home"
            />
            <p className="text-xs text-slate-500">This will be attempt {parcel.deliveryAttempts + 1} of 3.</p>
          </div>
        ) : null}

        {isLastAttempt ? (
          <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            This is the third failed attempt. The parcel will be returned to the sender and cannot be changed again.
          </p>
        ) : null}

        {status === "DELIVERED" ? (
          <div className="space-y-1.5">
            <Label htmlFor="receiver-name">Received by (required)</Label>
            <Input
              id="receiver-name"
              value={receiverName}
              onChange={(event) => setReceiverName(event.target.value)}
              maxLength={120}
              required
            />
            {parcel.paymentMethod === "COD" ? (
              <p className="text-xs font-medium text-amber-700">
                Collect {formatPoishaAsBDT(parcel.codAmount)} cash on delivery before confirming.
              </p>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isIncomplete || isSaving}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {isSaving ? "Saving..." : "Confirm update"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
