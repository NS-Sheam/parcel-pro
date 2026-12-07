'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, Plus, ShieldCheck, UserRound, Users, UserX } from 'lucide-react';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { StatCard } from '@/components/dashboard/StatCard';
import { StatusBadge } from '@/components/dashboard/Badges';
import { ErrorState, LoadingState } from '@/components/dashboard/DataState';
import { Button, buttonVariants } from '@/components/ui/button';
import { apiRequest } from '@/lib/api';
import type { AdminDashboard } from '@/lib/api-types';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const result = await apiRequest<AdminDashboard>('/dashboard/admin');
        if (cancelled) return;
        setData(result);
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : 'Unable to load the dashboard.');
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
        title="Admin overview"
        description="Platform-wide account and branch health. Parcel metrics will appear once the parcel module is enabled."
        actions={
          <Link
            href="/dashboard/admin/operators/create"
            className={cn(buttonVariants({ variant: 'default' }), 'bg-emerald-600 text-white hover:bg-emerald-700')}
          >
            <Plus className="size-4" aria-hidden="true" />
            Create operator
          </Link>
        }
      />

      {isLoading ? <LoadingState label="Loading admin overview..." /> : null}
      {!isLoading && error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setIsLoading(true);
            setError(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}

      {!isLoading && !error && data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Active operators"
              value={data.operators.active}
              hint={`${data.operators.total} total operator accounts`}
              icon={Users}
              tone="emerald"
            />
            <StatCard
              label="Suspended operators"
              value={data.operators.suspended}
              hint="Access blocked until reactivated"
              icon={UserX}
              tone="amber"
            />
            <StatCard
              label="Branches"
              value={data.branches.active}
              hint={`${data.branches.total} total, ${data.branches.inactive} inactive`}
              icon={Building2}
              tone="sky"
            />
            <StatCard
              label="Customers"
              value={data.customers.total}
              hint="Publicly registered customer accounts"
              icon={UserRound}
              tone="violet"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Recent operators</h3>
                  <p className="text-xs text-slate-500">Newest staff accounts created by Admins.</p>
                </div>
                <Link
                  href="/dashboard/admin/operators"
                  className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  View all
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              {data.recentOperators.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm font-medium text-slate-900">No operators yet</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Create the first branch operator account to get started.
                  </p>
                  <Link
                    href="/dashboard/admin/operators/create"
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-4')}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Create operator
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.recentOperators.map((operator) => (
                    <li key={operator._id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/admin/operators/${operator._id}`}
                          className="truncate text-sm font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          {operator.name}
                        </Link>
                        <p className="truncate text-xs text-slate-500">{operator.email}</p>
                        <p className="truncate text-[11px] text-slate-400">
                          {operator.branch
                            ? `${operator.branch.name} · ${operator.branch.district}`
                            : 'No branch assigned'}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <StatusBadge status={operator.status} />
                        <span className="text-[11px] text-slate-400">{formatDateTime(operator.createdAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-900">Quick actions</h3>
                <p className="mt-1 text-xs text-slate-500">Manage staff access and branch assignments.</p>
                <div className="mt-4 flex flex-col gap-2">
                  <Link
                    href="/dashboard/admin/operators/create"
                    className={cn(
                      buttonVariants({ variant: 'default', size: 'sm' }),
                      'justify-start bg-emerald-600 text-white hover:bg-emerald-700'
                    )}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Create operator
                  </Link>
                  <Link
                    href="/dashboard/admin/operators"
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'justify-start')}
                  >
                    <Users className="size-3.5" aria-hidden="true" />
                    Manage operators
                  </Link>
                  <Link
                    href="/dashboard/admin/branches"
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'justify-start')}
                  >
                    <Building2 className="size-3.5" aria-hidden="true" />
                    Review branches
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-900">Role changes are server-checked</p>
                    <p className="mt-1 text-xs leading-5 text-emerald-800">
                      Every Admin endpoint verifies the JWT, reloads the live user record, and re-checks the Admin role.
                      Client-supplied roles are never trusted.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
            <Button type="button" variant="ghost" size="xs" className="pointer-events-none -ml-1 px-1">
              <ArrowRight className="size-3" aria-hidden="true" />
            </Button>
            <p>
              Parcel counts, COD totals, and financial reporting are intentionally omitted until the parcel and payment
              modules are implemented. This dashboard never displays fabricated data.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
