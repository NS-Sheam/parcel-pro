import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}

/** A table on wide screens and labelled cards on phones, from the same columns. */
export function DataTable<T>({ columns, rows, rowKey }: DataTableProps<T>) {
  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {columns.map((column) => (
                <th key={column.header} scope="col" className={cn('px-3 py-3 font-semibold', column.className)}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-slate-50/70">
                {columns.map((column) => (
                  <td key={column.header} className={cn('px-3 py-3 align-middle', column.className)}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 lg:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)}>
            <dl className="space-y-2 px-4 py-3.5 text-sm">
              {columns.map((column) => (
                <div key={column.header} className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-xs uppercase tracking-wide text-slate-400">{column.header}</dt>
                  <dd className="min-w-0 break-words text-right">{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export function TableSkeleton({ rows = 6, label = 'Loading...' }: { rows?: number; label?: string }) {
  return (
    <div role="status" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-full" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-11 w-full" />
      ))}
    </div>
  );
}
