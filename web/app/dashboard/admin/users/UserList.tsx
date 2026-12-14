'use client';

import { useState } from 'react';
import { Users } from 'lucide-react';
import { RoleBadge, StatusBadge } from '@/components/dashboard/Badges';
import { ErrorState } from '@/components/dashboard/DataState';
import { DataTable, TableSkeleton, type Column } from '@/components/dashboard/DataTable';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { FilterBar, FilterSelect } from '@/components/dashboard/ListFilters';
import { Pagination } from '@/components/dashboard/Pagination';
import { UserDetailDialog } from '@/components/dashboard/UserDetailDialog';
import { Button } from '@/components/ui/button';
import type { AdminUser } from '@/lib/api-types';
import { formatDate } from '@/lib/format';
import { useListQuery, usePaginatedList, useSearchInput } from '@/lib/list-query';

const ROLES = [
  ['ADMIN', 'Admin'],
  ['OPERATOR', 'Operator'],
  ['CUSTOMER', 'Customer'],
] as const;

const STATUSES = [
  ['ACTIVE', 'Active'],
  ['SUSPENDED', 'Suspended'],
  ['DEACTIVATED', 'Deactivated'],
] as const;

export function UserList({ currentUserId }: { currentUserId: string }) {
  const query = useListQuery();
  const { search, update } = query;
  const [searchInput, setSearchInput] = useSearchInput(search, update);
  const [selected, setSelected] = useState<AdminUser | null>(null);

  const role = query.filter(
    'role',
    ROLES.map(([value]) => value)
  );
  const status = query.filter(
    'status',
    STATUSES.map(([value]) => value)
  );

  const { response, isLoading, error, reload } = usePaginatedList<AdminUser>('/admin/users', query, {
    search,
    role,
    status,
  });

  const hasFilters = Boolean(search || role || status);
  const clear = () => {
    setSearchInput('');
    update({ search: '', role: '', status: '' });
  };

  const columns: Column<AdminUser>[] = [
    {
      header: 'Name',
      cell: (user) => (
        <span className="font-semibold text-slate-900">
          {user.name}
          {user._id === currentUserId ? <span className="font-normal text-slate-400"> (you)</span> : null}
        </span>
      ),
    },
    { header: 'Email', cell: (user) => <span className="break-all text-slate-600">{user.email}</span> },
    { header: 'Role', cell: (user) => <RoleBadge role={user.role} /> },
    { header: 'Status', cell: (user) => <StatusBadge status={user.status} /> },
    {
      header: 'Branch',
      cell: (user) =>
        user.role !== 'OPERATOR' ? (
          <span className="text-slate-400">—</span>
        ) : user.branch ? (
          user.branch.name
        ) : (
          <span className="text-xs font-medium text-rose-600">Unassigned</span>
        ),
    },
    {
      header: 'Registered',
      cell: (user) => <span className="whitespace-nowrap text-xs text-slate-500">{formatDate(user.createdAt)}</span>,
    },
    {
      header: 'Action',
      cell: (user) => (
        <Button type="button" variant="outline" size="xs" onClick={() => setSelected(user)}>
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <FilterBar
        search={{ label: 'Search', placeholder: 'Name or email', value: searchInput, onChange: setSearchInput }}
        onClear={hasFilters ? clear : undefined}
      >
        <FilterSelect
          label="Role"
          value={role}
          allLabel="All roles"
          options={ROLES}
          onChange={(value) => update({ role: value })}
        />
        <FilterSelect
          label="Account status"
          value={status}
          allLabel="All statuses"
          options={STATUSES}
          onChange={(value) => update({ status: value })}
        />
      </FilterBar>

      {isLoading ? <TableSkeleton label="Loading users..." /> : null}
      {!isLoading && error ? <ErrorState message={error} onRetry={reload} /> : null}

      {!isLoading && response ? (
        response.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title={hasFilters ? 'No matching users' : 'No users yet'}
            description={hasFilters ? 'Try a different search term or filter.' : 'Accounts will appear here.'}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <DataTable columns={columns} rows={response.data} rowKey={(user) => user._id} />
            <Pagination
              pagination={response.pagination}
              itemName="users"
              update={update}
              className="border-t border-slate-100"
            />
          </div>
        )
      ) : null}

      {selected ? (
        <UserDetailDialog
          user={selected}
          isSelf={selected._id === currentUserId}
          onClose={() => setSelected(null)}
          onUpdated={(user) => {
            setSelected(user);
            reload();
          }}
        />
      ) : null}
    </>
  );
}
