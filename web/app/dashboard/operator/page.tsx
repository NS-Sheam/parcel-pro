"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  Inbox,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  Truck,
  Undo2,
  Warehouse,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { formatParcelStatusLabel, ParcelStatusBadge } from "@/components/dashboard/ParcelBadges";
import { OperatorParcelList } from "@/components/operator/OperatorParcelList";
import { StatCard } from "@/components/dashboard/StatCard";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { apiRequest } from "@/lib/api";
import type { OperatorDashboard, ParcelStatus } from "@/lib/api-types";
import { formatDateTime, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS_CARDS: Array<{
  status: ParcelStatus;
  icon: LucideIcon;
  tone: "emerald" | "sky" | "amber" | "rose" | "violet" | "slate";
}> = [
  { status: "BOOKED", icon: ClipboardList, tone: "sky" },
  { status: "RECEIVED_AT_ORIGIN", icon: Inbox, tone: "violet" },
  { status: "IN_TRANSIT", icon: Truck, tone: "amber" },
  { status: "RECEIVED_AT_DESTINATION", icon: Warehouse, tone: "sky" },
  { status: "OUT_FOR_DELIVERY", icon: PackageCheck, tone: "violet" },
  { status: "DELIVERY_FAILED", icon: XCircle, tone: "amber" },
  { status: "DELIVERED", icon: CheckCircle2, tone: "emerald" },
  { status: "RETURN_TO_SENDER", icon: Undo2, tone: "rose" },
  { status: "CANCELLED", icon: Ban, tone: "slate" },
];

export default function OperatorOverviewPage() {
  const [data, setData] = useState<OperatorDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const result = await apiRequest<OperatorDashboard>("/dashboard/operator");
        if (cancelled) return;
        setData(result);
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(
          loadError instanceof Error ? loadError.message : "Unable to load your dashboard."
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  return (
    <div>
      <PageHeader
        title="Branch overview"
        description={data?.branch ? `${data.branch.name} (${data.branch.branchCode}) parcel activity.` : "Your branch parcel activity."}
        actions={
          <Link
            href="/dashboard/operator/parcels"
            className={cn(
              buttonVariants({ variant: "default" }),
              "bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            <Package className="size-4" aria-hidden="true" />
            Branch parcels
          </Link>
        }
      />

      {isLoading ? <LoadingState label="Loading branch overview..." /> : null}
      {!isLoading && error ? (
        <ErrorState message={error} onRetry={() => {
          setIsLoading(true);
          setError(null);
          setReloadKey((key) => key + 1);
        }} />
      ) : null}

      {!isLoading && !error && data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <StatLink href="/dashboard/operator/parcels">
              <StatCard label="Total parcels" value={data.parcels.total} icon={Package} tone="emerald" />
            </StatLink>
            {STATUS_CARDS.map(({ status, icon, tone }) => (
              <StatLink key={status} href={`/dashboard/operator/parcels?status=${status}`}>
                <StatCard
                  label={formatParcelStatusLabel(status)}
                  value={data.parcels.byStatus[status]}
                  icon={icon}
                  tone={tone}
                />
              </StatLink>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                <h3 className="text-sm font-semibold text-slate-900">Recently updated parcels</h3>
                <Link href="/dashboard/operator/parcels" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  View all
                </Link>
              </div>
              {data.parcels.recentParcels.length > 0 ? (
                <OperatorParcelList parcels={data.parcels.recentParcels} />
              ) : (
                <EmptyState icon={Package} title="No parcels yet" description="Branch parcels will appear here." />
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900">Recent activity</h3>
              {data.parcels.recentActivity.length > 0 ? (
                <ul className="mt-2 divide-y divide-slate-100">
                  {data.parcels.recentActivity.map((event) => (
                    <li key={event._id}>
                      <Link
                        href={`/dashboard/operator/parcels/${event.parcelId}`}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-slate-50"
                      >
                        <span className="min-w-0">
                          <span className="block break-all font-mono text-xs font-semibold text-slate-900">
                            {event.trackingId}
                          </span>
                          <span className="text-xs text-slate-500">{formatDateTime(event.at)}</span>
                        </span>
                        <ParcelStatusBadge status={event.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No activity recorded yet.</p>
              )}
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Your branch</h3>
                  <p className="text-xs text-slate-500">
                    All parcel operations are restricted to this branch.
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    data.branch?.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  }
                >
                  {data.branch?.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Branch name</dt>
                  <dd className="text-sm font-medium text-slate-900">{data.branch?.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Branch code</dt>
                  <dd className="text-sm font-medium text-slate-900">{data.branch?.branchCode}</dd>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-slate-500">Location</dt>
                    <dd className="text-sm font-medium text-slate-900">
                      {data.branch?.area}, {data.branch?.district}
                      <span className="block text-xs font-normal text-slate-500">
                        {data.branch?.address}
                      </span>
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Phone className="mt-0.5 size-4 text-slate-400" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-slate-500">Branch phone</dt>
                    <dd className="text-sm font-medium text-slate-900">
                      {formatPhone(data.branch?.phone)}
                    </dd>
                  </div>
                </div>
              </dl>
            </section>

            <section className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-900">Parcel operations</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Receive, dispatch and deliver parcels. {data.team.activeOperators} active{" "}
                  {data.team.activeOperators === 1 ? "operator" : "operators"} at this branch.
                </p>
                <Link
                  href="/dashboard/operator/parcels"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "mt-4 justify-start"
                  )}
                >
                  <Package className="size-3.5" aria-hidden="true" />
                  Open branch parcels
                </Link>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-500">
                <p className="font-semibold text-slate-700">Branch isolation</p>
                <p className="mt-1">
                  Your branch is read from your authenticated user record. The frontend cannot
                  pass a different branch ID to unlock another branch&apos;s data.
                </p>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StatLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-xl transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [&>div]:h-full"
    >
      {children}
    </Link>
  );
}
