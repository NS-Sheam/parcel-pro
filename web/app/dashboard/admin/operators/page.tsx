"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/Badges";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { ErrorState } from "@/components/dashboard/DataState";
import { TableSkeleton } from "@/components/dashboard/DataTable";
import { Pagination } from "@/components/dashboard/Pagination";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { apiRequest } from "@/lib/api";
import type { AdminBranch, Operator } from "@/lib/api-types";
import { useListQuery, usePaginatedList, useSearchInput } from "@/lib/list-query";
import { formatDateTime, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

function OperatorList() {
  const query = useListQuery();
  const { search, update } = query;
  const [searchInput, setSearchInput] = useSearchInput(search, update);
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const status = query.filter("status", ["ACTIVE", "SUSPENDED", "DEACTIVATED"]);
  const rawBranchId = query.filter("branchId");
  const branchId = /^[a-f0-9]{24}$/i.test(rawBranchId) ? rawBranchId : "";

  const { response, isLoading, error, reload } = usePaginatedList<Operator>("/admin/operators", query, {
    search,
    status,
    branchId,
    sort: "-createdAt",
  });
  const operators = response?.data ?? [];

  useEffect(() => {
    let cancelled = false;

    const loadBranches = async () => {
      try {
        const result = await apiRequest<AdminBranch[]>("/admin/branches");
        if (!cancelled) {
          setBranches(result);
        }
      } catch {
        if (!cancelled) {
          setBranches([]);
        }
      }
    };

    void loadBranches();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasFilters = search.length > 0 || status.length > 0 || branchId.length > 0;

  const clearFilters = () => {
    setSearchInput("");
    update({ search: "", status: "", branchId: "" });
  };

  return (
    <div>
      <PageHeader
        title="Operator management"
        description="Create staff accounts, assign one branch, and control access. Only Admins can use these endpoints."
        actions={
          <Link
            href="/dashboard/admin/operators/create"
            className={cn(
              buttonVariants({ variant: "default" }),
              "bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            Create operator
          </Link>
        }
      />

      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="operator-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="operator-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by name or email"
                className="h-9 pl-8"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:w-[420px]">
            <div className="space-y-1.5">
              <Label htmlFor="operator-status">Status</Label>
              <Select
                id="operator-status"
                className="h-9"
                value={status}
                onChange={(event) => update({ status: event.target.value })}
              >
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="DEACTIVATED">Deactivated</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="operator-branch">Branch</Label>
              <Select
                id="operator-branch"
                className="h-9"
                value={branchId}
                onChange={(event) => update({ branchId: event.target.value })}
              >
                <option value="">All branches</option>
                {branches.map((branch) => (
                  <option key={branch._id} value={branch._id}>
                    {branch.name} ({branch.branchCode})
                    {branch.isActive ? "" : " — inactive"}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {hasFilters ? (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {isLoading ? <TableSkeleton label="Loading operators..." /> : null}
      {!isLoading && error ? <ErrorState message={error} onRetry={reload} /> : null}

      {!isLoading && response ? (
        operators.length === 0 ? (
          <EmptyState
            icon={Users}
            title={hasFilters ? "No matching operators" : "No operators yet"}
            description={
              hasFilters
                ? "Try adjusting the search term, status, or branch filter."
                : "Create the first operator account and assign it to an active branch."
            }
            action={
              hasFilters ? (
                <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Link
                  href="/dashboard/admin/operators/create"
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Create operator
                </Link>
              )
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Operator</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Phone</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Branch</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Last login</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {operators.map((operator) => (
                    <tr key={operator._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          href={`/dashboard/admin/operators/${operator._id}`}
                          className="font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          {operator.name}
                        </Link>
                        <p className="text-xs text-slate-500">{operator.email}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{formatPhone(operator.phone)}</td>
                      <td className="px-4 py-3">
                        {operator.branch ? (
                          <div>
                            <p className="font-medium text-slate-800">{operator.branch.name}</p>
                            <p className="text-xs text-slate-500">
                              {operator.branch.branchCode} · {operator.branch.district}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-rose-600">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={operator.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {operator.lastLoginAt ? formatDateTime(operator.lastLoginAt) : "Never"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/dashboard/admin/operators/${operator._id}`}
                          className={buttonVariants({ variant: "outline", size: "xs" })}
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              pagination={response.pagination}
              itemName="operators"
              update={update}
              className="border-t border-slate-100"
            />
          </div>
        )
      ) : null}
    </div>
  );
}

export default function AdminOperatorsPage() {
  return (
    <Suspense fallback={<TableSkeleton label="Loading operators..." />}>
      <OperatorList />
    </Suspense>
  );
}
