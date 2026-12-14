"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { MapPin, Package, RefreshCw, Search } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { EmptyState } from "@/components/dashboard/EmptyState";
import {
  formatParcelStatusLabel,
  ParcelPaymentStatusBadge,
  ParcelStatusBadge,
} from "@/components/dashboard/ParcelBadges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError, apiRequest, publicApiRequest } from "@/lib/api";
import type { TrackingBranch, TrackingResult } from "@/lib/api-types";
import { authClient } from "@/lib/auth-client";
import { formatDateTime, formatPhone } from "@/lib/format";
import { formatBDT, formatWeight } from "@/lib/parcel-payment-format";
import { cn } from "@/lib/utils";

const formatBranch = (branch: TrackingBranch | null): string =>
  branch ? `${branch.name}, ${branch.district}` : "Not available";

/** The owner gets the private view; everyone else, and every other parcel, gets the public one. */
const fetchTracking = async (trackingId: string, isCustomer: boolean): Promise<TrackingResult> => {
  const id = encodeURIComponent(trackingId);
  if (isCustomer) {
    try {
      return await apiRequest<TrackingResult>(`/parcels/my-parcels/tracking/${id}`);
    } catch (error) {
      if (!(error instanceof ApiError) || ![401, 403, 404].includes(error.status)) throw error;
    }
  }
  return publicApiRequest<TrackingResult>(`/parcels/tracking/${id}`);
};

type Lookup = { key: string; result?: TrackingResult; error?: string; notFound?: boolean };

export function TrackingView() {
  const router = useRouter();
  const pathname = usePathname();
  const trackingId = (useSearchParams().get("trackingId") ?? "").trim().toUpperCase();
  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const isCustomer = session?.user?.role === "CUSTOMER";

  const [input, setInput] = useState(trackingId);
  const [syncedId, setSyncedId] = useState(trackingId);
  const [reloadKey, setReloadKey] = useState(0);
  const [lookup, setLookup] = useState<Lookup | null>(null);

  // Keep the field in step with browser back/forward.
  if (syncedId !== trackingId) {
    setSyncedId(trackingId);
    setInput(trackingId);
  }

  const key = `${trackingId}:${isCustomer}:${reloadKey}`;

  useEffect(() => {
    if (!trackingId || isSessionPending) return;
    let active = true;

    fetchTracking(trackingId, isCustomer)
      .then((result) => active && setLookup({ key, result }))
      .catch((error: unknown) => {
        if (!active) return;
        const status = error instanceof ApiError ? error.status : 0;
        setLookup(
          status === 404 || status === 400
            ? { key, notFound: true }
            : { key, error: error instanceof ApiError ? error.message : "Tracking could not be loaded." }
        );
      });

    return () => {
      active = false;
    };
  }, [trackingId, isCustomer, isSessionPending, key]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = input.trim().toUpperCase();
    if (!next) return;
    if (next === trackingId) {
      setReloadKey((value) => value + 1);
    } else {
      router.push(`${pathname}?trackingId=${encodeURIComponent(next)}`);
    }
  };

  const current = lookup?.key === key ? lookup : null;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm sm:flex-row"
      >
        <div className="relative flex-1">
          <label htmlFor="track-id" className="sr-only">
            Parcel Tracking ID
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            id="track-id"
            value={input}
            onChange={(event) => setInput(event.target.value.toUpperCase())}
            maxLength={50}
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="Enter Tracking ID (PKG-...)"
            className="h-11 border-0 pl-9 font-mono shadow-none"
          />
        </div>
        <Button type="submit" size="lg" className="h-11 bg-emerald-600 px-6 text-white hover:bg-emerald-700">
          Track parcel
        </Button>
      </form>

      {!trackingId ? (
        <EmptyState
          icon={Package}
          title="Track a parcel"
          description="Enter the Tracking ID from your booking to see where it is."
        />
      ) : !current ? (
        <LoadingState label="Looking up your parcel..." />
      ) : current.notFound ? (
        <EmptyState
          icon={Search}
          title="No parcel found"
          description={`We could not find a parcel with the Tracking ID ${trackingId}. Check the ID and try again.`}
        />
      ) : current.error ? (
        <ErrorState message={current.error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : current.result ? (
        <TrackingDetails result={current.result} onRefresh={() => setReloadKey((value) => value + 1)} />
      ) : null}
    </div>
  );
}

function TrackingDetails({ result, onRefresh }: { result: TrackingResult; onRefresh: () => void }) {
  const newestFirst = [...result.history].reverse();
  const latest = newestFirst[0];
  // The parcel record is authoritative if a history entry was ever missed.
  const latestMatches = latest?.status === result.status;
  const details = result.private;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="break-all font-mono text-xs font-semibold text-emerald-800">{result.trackingId}</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {formatParcelStatusLabel(result.status)}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {formatDateTime(latestMatches ? latest.at : result.updatedAt)}
              {latestMatches && latest.location ? ` · ${formatBranch(latest.location)}` : ""}
            </p>
            {latestMatches && latest.note ? <p className="mt-1 text-sm text-slate-700">{latest.note}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            <ParcelStatusBadge status={result.status} />
            <Button type="button" variant="outline" size="sm" onClick={onRefresh}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle>Tracking history</CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <ol>
              {newestFirst.map((event, index) => (
                <li key={`${event.status}-${event.at}`} className="relative flex gap-3 pb-6 last:pb-0">
                  {index < newestFirst.length - 1 ? (
                    <span className="absolute left-[7px] top-4 h-full w-px bg-slate-200" aria-hidden="true" />
                  ) : null}
                  <span
                    className={cn(
                      "relative mt-1 size-4 shrink-0 rounded-full border-2",
                      index === 0 ? "border-emerald-600 bg-emerald-600 ring-4 ring-emerald-100" : "border-slate-300 bg-white"
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{formatParcelStatusLabel(event.status)}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(event.at)}</p>
                    {event.location ? (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="size-3 shrink-0" aria-hidden="true" />
                        {formatBranch(event.location)}
                      </p>
                    ) : null}
                    {event.note ? <p className="mt-0.5 text-xs text-slate-600">{event.note}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Booking</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 text-sm">
              <Detail label="Origin" value={formatBranch(result.originBranch)} />
              <Detail label="Destination" value={formatBranch(result.destinationBranch)} />
              {result.currentBranch ? <Detail label="Currently at" value={formatBranch(result.currentBranch)} /> : null}
              <Detail label="Booked on" value={formatDateTime(result.bookedAt)} />
              <Detail label="Last updated" value={formatDateTime(result.updatedAt)} />
            </CardContent>
          </Card>

          {details ? (
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle>Your parcel</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-sm">
                <Detail label="Recipient" value={`${details.recipient.name} · ${formatPhone(details.recipient.phone)}`} />
                <Detail
                  label="Delivery address"
                  value={[details.recipient.address, details.recipient.area, details.recipient.district]
                    .filter(Boolean)
                    .join(", ")}
                />
                <Detail label="Contents" value={`${details.description} · ${formatWeight(details.weight)}`} />
                <Detail label="Charge" value={`${formatBDT(details.totalCharge)} · ${details.paymentMethod}`} />
                {details.receiverName ? <Detail label="Received by" value={details.receiverName} /> : null}
                <ParcelPaymentStatusBadge
                  paymentMethod={details.paymentMethod}
                  paymentStatus={details.paymentStatus}
                />
                <Link
                  href={`/dashboard/customer/parcels/${details.parcelId}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
                >
                  Open booking
                </Link>
              </CardContent>
            </Card>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
              Personal and payment details are only shown to the signed-in customer who booked this parcel.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 text-slate-800">{value}</p>
    </div>
  );
}
