import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { Pagination as PaginationState } from '@/lib/api';
import { PAGE_SIZES } from '@/lib/list-query';
import { cn } from '@/lib/utils';

interface Props {
  pagination: PaginationState;
  /** Plural, e.g. "payments". */
  itemName: string;
  update: (changes: Record<string, string>) => void;
  className?: string;
}

export function Pagination({ pagination: { page, limit, total, totalPages }, itemName, update, className }: Props) {
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        'flex flex-col items-center justify-between gap-3 px-4 py-3 text-xs text-slate-600 sm:flex-row',
        className
      )}
    >
      <p>
        Showing {start}–{end} of <span className="font-semibold">{total}</span> {itemName}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2 whitespace-nowrap">
          Per page
          <Select
            className="h-7 w-16 text-xs md:text-xs"
            value={String(limit)}
            onChange={(event) => update({ limit: event.target.value })}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </Select>
        </label>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => update({ page: String(page - 1) })}
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
            Previous
          </Button>
          <span className="whitespace-nowrap font-medium">
            Page {page} of {Math.max(1, totalPages)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => update({ page: String(page + 1) })}
          >
            Next
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  );
}
