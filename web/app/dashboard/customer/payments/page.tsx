'use client';

import { Suspense, useState } from 'react';
import { BadgeCheck, Banknote, CreditCard, Receipt } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/DataState';
import { DataTable, TableSkeleton, type Column } from '@/components/dashboard/DataTable';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { FilterBar, FilterSelect } from '@/components/dashboard/ListFilters';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { Pagination } from '@/components/dashboard/Pagination';
import { StatCard } from '@/components/dashboard/StatCard';
import { PaymentDetailDialog } from '@/components/payment/PaymentDetailDialog';
import { PAYMENT_STATUS_OPTIONS, PaymentStatusBadge } from '@/components/payment/PaymentStatusBadge';
import { Button } from '@/components/ui/button';
import type { PaymentRow, PaymentSummary } from '@/lib/api-types';
import { formatDateTime } from '@/lib/format';
import { useListQuery, usePaginatedList, useSearchInput } from '@/lib/list-query';
import { formatPoishaAsBDT } from '@/lib/parcel-payment-format';

const PROVIDERS = [
  ['STRIPE', 'Stripe'],
  ['SSLCOMMERZ', 'SSLCommerz'],
] as const;

function PaymentHistory() {
  const query = useListQuery();
  const { search, update } = query;
  const [searchInput, setSearchInput] = useSearchInput(search, update);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const status = query.filter(
    'status',
    PAYMENT_STATUS_OPTIONS.map(([value]) => value)
  );
  const provider = query.filter(
    'provider',
    PROVIDERS.map(([value]) => value)
  );

  // The API identifies the customer from the session; no customer ID is sent.
  const { response, summary, isLoading, error, reload } = usePaginatedList<PaymentRow, PaymentSummary>(
    '/payments/history',
    query,
    { search, status, provider }
  );

  const hasFilters = Boolean(search || status || provider);
  const clear = () => {
    setSearchInput('');
    update({ search: '', status: '', provider: '' });
  };

  const columns: Column<PaymentRow>[] = [
    {
      header: 'Transaction ID',
      cell: (row) => (
        <span className="block break-all font-mono text-xs text-slate-700 lg:max-w-52">
          {row.transactionId ?? row._id}
        </span>
      ),
    },
    {
      header: 'Parcel Tracking ID',
      cell: (row) => <span className="font-mono text-xs font-semibold">{row.parcel?.trackingId ?? '—'}</span>,
    },
    { header: 'Method', cell: (row) => <span className="text-xs">Prepaid · {row.provider}</span> },
    {
      header: 'Amount',
      cell: (row) => <span className="whitespace-nowrap font-semibold">{formatPoishaAsBDT(row.amountPoisha)}</span>,
    },
    { header: 'Status', cell: (row) => <PaymentStatusBadge status={row.status} /> },
    { header: 'Date', cell: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.date)}</span> },
    {
      header: 'Action',
      cell: (row) => (
        <Button type="button" variant="outline" size="xs" onClick={() => setSelectedId(row._id)}>
          View Details
        </Button>
      ),
    },
  ];

  return (
    <>
      {summary ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <StatCard label="Total paid" value={formatPoishaAsBDT(summary.collectedPoisha)} icon={Banknote} />
          <StatCard label="Successful payments" value={summary.successful} icon={BadgeCheck} tone="sky" />
          <StatCard label="Total transactions" value={summary.totalTransactions} icon={Receipt} tone="slate" />
        </div>
      ) : null}

      <FilterBar
        search={{
          label: 'Search',
          placeholder: 'Transaction ID or tracking ID',
          value: searchInput,
          onChange: setSearchInput,
        }}
        onClear={hasFilters ? clear : undefined}
      >
        <FilterSelect
          label="Payment status"
          value={status}
          allLabel="All statuses"
          options={PAYMENT_STATUS_OPTIONS}
          onChange={(value) => update({ status: value })}
        />
        <FilterSelect
          label="Payment method"
          value={provider}
          allLabel="All methods"
          options={PROVIDERS}
          onChange={(value) => update({ provider: value })}
        />
      </FilterBar>

      {isLoading ? <TableSkeleton label="Loading your payments..." /> : null}
      {!isLoading && error ? <ErrorState message={error} onRetry={reload} /> : null}

      {!isLoading && response ? (
        response.data.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title={hasFilters ? 'No matching payments' : 'No payments yet'}
            description={
              hasFilters
                ? 'Try a different search term or filter.'
                : 'Online payments for your prepaid bookings will appear here.'
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <DataTable columns={columns} rows={response.data} rowKey={(row) => row._id} />
            <Pagination
              pagination={response.pagination}
              itemName="payments"
              update={update}
              className="border-t border-slate-100"
            />
          </div>
        )
      ) : null}

      {selectedId ? (
        <PaymentDetailDialog
          path={`/payments/history/${selectedId}`}
          onClose={() => setSelectedId(null)}
          bookingHref={(parcelId) => `/dashboard/customer/parcels/${parcelId}`}
        />
      ) : null}
    </>
  );
}

export default function CustomerPaymentsPage() {
  return (
    <div>
      <PageHeader title="Payment history" description="Your online payments for prepaid bookings." />
      <Suspense fallback={<TableSkeleton />}>
        <PaymentHistory />
      </Suspense>
    </div>
  );
}
