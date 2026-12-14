'use client';

import { Suspense } from 'react';
import { Package, Search } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/DataState';
import { TableSkeleton } from '@/components/dashboard/DataTable';
import { Pagination } from '@/components/dashboard/Pagination';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { formatParcelStatusLabel } from '@/components/dashboard/ParcelBadges';
import { OperatorParcelList } from '@/components/operator/OperatorParcelList';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { OperatorParcelSummary, ParcelStatus } from '@/lib/api-types';
import { useListQuery, usePaginatedList, useSearchInput } from '@/lib/list-query';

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

function BranchParcels() {
  const query = useListQuery();
  const { search, update } = query;
  const [searchInput, setSearchInput] = useSearchInput(search, update);
  const status = query.filter('status', STATUSES);

  //  ?page=3&limit=10&search=PKG-123&status=IN_TRANSIT

  const { response, isLoading, error, reload } = usePaginatedList<OperatorParcelSummary>('/operator/parcels', query, {
    search: search.slice(0, 50),
    status,
  });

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
            onChange={(event) => update({ status: event.target.value })}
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

      {isLoading ? <TableSkeleton label="Loading branch parcels..." /> : null}
      {!isLoading && error ? <ErrorState message={error} onRetry={reload} /> : null}

      {!isLoading && response ? (
        response.data.length === 0 ? (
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
            <OperatorParcelList parcels={response.data} />
            <Pagination
              pagination={response.pagination}
              itemName="parcels"
              update={update}
              className="border-t border-slate-100"
            />
          </div>
        )
      ) : null}
    </div>
  );
}

export default function OperatorParcelsPage() {
  return (
    <div>
      <PageHeader title="Branch parcels" description="Parcels sent from or to your assigned branch." />
      <Suspense fallback={<TableSkeleton />}>
        <BranchParcels />
      </Suspense>
    </div>
  );
}
