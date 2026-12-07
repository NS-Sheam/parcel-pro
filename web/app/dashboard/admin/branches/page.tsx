'use client';

import { useEffect, useMemo, useState } from 'react';
import { Building2, MapPin, Phone, Plus, Search, Users } from 'lucide-react';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { ErrorState, LoadingState } from '@/components/dashboard/DataState';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/lib/api';
import type { AdminBranch } from '@/lib/api-types';
import { formatPhone } from '@/lib/format';
import Link from 'next/link';
import { cn } from 'cn';
import { buttonVariants } from '@/components/ui/button';

export default function AdminBranchesPage() {
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const result = await apiRequest<AdminBranch[]>('/admin/branches');
        if (cancelled) return;
        setBranches(result);
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : 'Unable to load branches.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return branches;
    }
    return branches.filter((branch) =>
      [branch.name, branch.branchCode, branch.district, branch.area].join(' ').toLowerCase().includes(term)
    );
  }, [branches, search]);

  const activeCount = branches.filter((branch) => branch.isActive).length;

  return (
    <div>
      <PageHeader
        title="Branches"
        description={`${activeCount} active branch${
          activeCount === 1 ? '' : 'es'
        } available for operator assignment. Branch data is read-only in this milestone.`}
        actions={
          <Link
            href="/dashboard/admin/branches/create"
            className={cn(buttonVariants({ variant: 'default' }), 'bg-emerald-600 text-white hover:bg-emerald-700')}
          >
            <Plus className="size-4" aria-hidden="true" />
            Create branch
          </Link>
        }
      />

      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="max-w-md space-y-1.5">
          <Label htmlFor="branch-search">Search branches</Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="branch-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, code, district, or area"
              className="h-9 pl-8"
            />
          </div>
        </div>
      </div>

      {isLoading ? <LoadingState label="Loading branches..." /> : null}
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

      {!isLoading && !error ? (
        filtered.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={search ? 'No matching branches' : 'No branches found'}
            description={
              search
                ? 'Try a different branch name, code, district, or area.'
                : 'Branches must exist before operators can be assigned. Add branch records before creating operator accounts.'
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Branch
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Location
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Contact
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Operators
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((branch) => (
                    <tr key={branch._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{branch.name}</p>
                        <p className="text-xs text-slate-500">{branch.branchCode}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-1.5 text-slate-700">
                          <MapPin className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <div>
                            <p className="font-medium">{branch.district}</p>
                            <p className="text-xs text-slate-500">{branch.area}</p>
                            <p className="text-xs text-slate-400">{branch.address}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Phone className="size-3.5 text-slate-400" aria-hidden="true" />
                          {formatPhone(branch.phone)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Users className="size-3.5 text-slate-400" aria-hidden="true" />
                          {branch.operatorCount} active
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={
                            branch.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }
                        >
                          {branch.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              Showing {filtered.length} of {branches.length} branches
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
