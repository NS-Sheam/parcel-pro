'use client';

import { Suspense, useState } from 'react';
import { BadgeCheck, Banknote, Clock, CreditCard, RotateCcw, XCircle } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/DataState';
import { DataTable, TableSkeleton, type Column } from '@/components/dashboard/DataTable';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { FilterBar, FilterDate, FilterSelect } from '@/components/dashboard/ListFilters';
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

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function PaymentList() {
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
  const date = (name: string) => {
    const value = query.filter(name);
    return DATE_PATTERN.test(value) ? value : '';
  };
  const fromDate = date('fromDate');
  const toDate = date('toDate');

  const { response, summary, isLoading, error, reload } = usePaginatedList<PaymentRow, PaymentSummary>(
    '/admin/payments',
    query,
    { search, status, provider, fromDate, toDate }
  );

  const hasFilters = Boolean(search || status || provider || fromDate || toDate);
  const clear = () => {
    setSearchInput('');
    update({ search: '', status: '', provider: '', fromDate: '', toDate: '' });
  };

  const columns: Column<PaymentRow>[] = [
    {
      header: 'Transaction ID',
      cell: (row) => (
        <span className="block break-all font-mono text-xs text-slate-700 lg:max-w-40">
          {row.transactionId ?? row._id}
        </span>
      ),
    },
    {
      header: 'Parcel',
      cell: (row) =>
        row.parcel ? (
          <>
            <p className="font-mono text-xs font-semibold text-slate-900 lg:max-w-36 lg:break-all">
              {row.parcel.trackingId}
            </p>
            <p className="text-xs text-slate-500">
              {row.parcel.originBranch?.district} → {row.parcel.destinationBranch?.district}
            </p>
          </>
        ) : (
          '—'
        ),
    },
    {
      header: 'Customer',
      cell: (row) =>
        row.customer ? (
          <>
            <p className="font-medium text-slate-800">{row.customer.name}</p>
            <p className="break-all text-xs text-slate-500">{row.customer.email}</p>
          </>
        ) : (
          '—'
        ),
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
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      {summary ? (
        <>
          <div className="mb-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label="Total collected"
              value={formatPoishaAsBDT(summary.collectedPoisha)}
              hint="Successful payments only"
              icon={Banknote}
            />
            <StatCard label="Successful" value={summary.successful} icon={BadgeCheck} tone="sky" />
            <StatCard label="Pending" value={summary.pending} icon={Clock} tone="amber" />
            <StatCard label="Failed" value={summary.failed} icon={XCircle} tone="rose" />
            <StatCard
              label="Refunded"
              value={summary.refunded}
              hint={formatPoishaAsBDT(summary.refundedPoisha)}
              icon={RotateCcw}
              tone="violet"
            />
          </div>
          <p className="mb-4 text-xs text-slate-500">
            Totals cover {summary.totalTransactions} transaction{summary.totalTransactions === 1 ? '' : 's'} matching
            the search, method and dates (all statuses). Cash on delivery is not included.
            {summary.needsReview > 0 ? ` ${summary.needsReview} need reconciliation review.` : ''}
          </p>
        </>
      ) : null}

      <FilterBar
        search={{
          label: 'Search',
          placeholder: 'Transaction ID, tracking ID, name or email',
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
        <FilterDate label="From date" value={fromDate} max={toDate} onChange={(value) => update({ fromDate: value })} />
        <FilterDate label="To date" value={toDate} min={fromDate} onChange={(value) => update({ toDate: value })} />
      </FilterBar>

      {isLoading ? <TableSkeleton label="Loading payments..." /> : null}
      {!isLoading && error ? <ErrorState message={error} onRetry={reload} /> : null}

      {!isLoading && response ? (
        response.data.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title={hasFilters ? 'No matching payments' : 'No payments yet'}
            description={
              hasFilters
                ? 'Try a different search term, status, method or date range.'
                : 'Payments appear here when customers start checkout.'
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
        <PaymentDetailDialog path={`/admin/payments/${selectedId}`} onClose={() => setSelectedId(null)} />
      ) : null}
    </>
  );
}

export default function AdminPaymentsPage() {
  return (
    <div>
      <PageHeader title="Payment management" description="Every online payment on the platform." />
      <Suspense fallback={<TableSkeleton />}>
        <PaymentList />
      </Suspense>
    </div>
  );
}
