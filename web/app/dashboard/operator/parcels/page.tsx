'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Package, Search } from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/dashboard/DataState';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { formatParcelStatusLabel } from '@/components/dashboard/ParcelBadges';
import { OperatorParcelList } from '@/components/operator/OperatorParcelList';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { ApiError, apiRequest } from '@/lib/api';
import type { OperatorParcelsResponse, ParcelStatus } from '@/lib/api-types';

const PAGE_SIZE = 10;

const STATUSES: ParcelStatus[] = [
  'BOOKED',
  'RECEIVED_AT_ORIGIN',
  'IN_TRANSIT',
  'RECEIVED_AT_DESTINATION',
  'OUT_FOR_DELIVERY',
  'DELIVERY_FAILED',
  'DELIVERED',
  'RETURN_TO_SENDER',
  'CANCELLED',
];

type Result = { key: string; data?: OperatorParcelsResponse; error?: string };

function BranchParcels() {
  const router = useRouter();
  const pathname = usePathname();
  const rawStatus = useSearchParams().get('status');
  const status = STATUSES.find((value) => value === rawStatus) ?? '';

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageStatus, setPageStatus] = useState(status);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  // A new status filter starts from the first page.
  if (pageStatus !== status) {
    setPageStatus(status);
    setPage(1);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== search) {
        setSearch(searchInput.trim());
        setPage(1);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  //  ?page=3&limit=10&search=PKG-123&status=IN_TRANSIT
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (search) params.set('search', search);
  if (status) params.set('status', status);
  const query = params.toString();
  const key = `${query}#${reloadKey}`;

  useEffect(() => {
    let active = true;
    apiRequest<OperatorParcelsResponse>(`/operator/parcels?${query}`)
      .then((data) => active && setResult({ key, data }))
      .catch(
        (error: unknown) =>
          active &&
          setResult({ key, error: error instanceof ApiError ? error.message : 'Unable to load branch parcels.' })
      );
    return () => {
      active = false;
    };
  }, [query, key]);

  const current = result?.key === key ? result : null;
  const pagination = current?.data?.pagination;

  return (
    <div>
      <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_240px]">
        <div className="space-y-1.5">
          <Label htmlFor="parcel-search">Search by Tracking ID</Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="parcel-search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              maxLength={50}
              placeholder="PKG-..."
              className="h-9 pl-8"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="parcel-status">Status</Label>
          <Select
            id="parcel-status"
            className="h-9"
            value={status}
            onChange={(event) =>
              router.replace(event.target.value ? `${pathname}?status=${event.target.value}` : pathname)
            }
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {formatParcelStatusLabel(value)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {!current ? (
        <LoadingState label="Loading branch parcels..." />
      ) : current.error || !current.data ? (
        <ErrorState
          message={current.error ?? 'Unable to load branch parcels.'}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : current.data.parcels.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No parcels found"
          description={
            search || status
              ? 'No parcels at your branch match these filters.'
              : 'Parcels sent from or to your branch will appear here.'
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <OperatorParcelList parcels={current.data.parcels} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
            <p>
              {pagination?.total} {pagination?.total === 1 ? 'parcel' : 'parcels'} · page {page} of{' '}
              {Math.max(1, pagination?.totalPages ?? 1)}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="size-4" aria-hidden="true" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= (pagination?.totalPages ?? 1)}
                onClick={() => setPage(page + 1)}
              >
                Next
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OperatorParcelsPage() {
  return (
    <div>
      <PageHeader title="Branch parcels" description="Parcels sent from or to your assigned branch." />
      <Suspense fallback={<LoadingState />}>
        <BranchParcels />
      </Suspense>
    </div>
  );
}
