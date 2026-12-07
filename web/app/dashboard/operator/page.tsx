"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarClock,
  MapPin,
  Package,
  Phone,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { ErrorState, LoadingState } from "@/components/dashboard/DataState";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { apiRequest } from "@/lib/api";
import type { OperatorDashboard } from "@/lib/api-types";
import { formatDateTime, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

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
        description="Your operational home. Parcel queues and branch actions will appear here once the parcel module is enabled."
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              label="Assigned branch"
              value={data.branch?.branchCode ?? "—"}
              hint={data.branch?.name ?? "No branch assigned"}
              icon={Building2}
              tone="sky"
            />
            <StatCard
              label="Active team"
              value={data.team.activeOperators}
              hint="Active operators at your branch"
              icon={Users}
              tone="emerald"
            />
            <StatCard
              label="Last login"
              value={data.operator.lastLoginAt ? "Recorded" : "First session"}
              hint={
                data.operator.lastLoginAt
                  ? formatDateTime(data.operator.lastLoginAt)
                  : "No login timestamp stored yet"
              }
              icon={CalendarClock}
              tone="slate"
            />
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
                  Receiving, dispatching, delivery attempts, and COD collection will be enabled
                  with the parcel module. Every operation will be checked against your assigned
                  branch on the server.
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
