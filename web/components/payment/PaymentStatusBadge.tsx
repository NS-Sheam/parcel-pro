import { Badge } from '@/components/ui/badge';
import type { PaymentViewStatus } from '@/lib/api-types';
import { cn } from '@/lib/utils';

export const PAYMENT_STATUS_OPTIONS: ReadonlyArray<readonly [PaymentViewStatus, string]> = [
  ['SUCCESS', 'Successful'],
  ['PENDING', 'Pending'],
  ['FAILED', 'Failed'],
  ['CANCELLED', 'Cancelled'],
  ['EXPIRED', 'Expired'],
  ['REFUNDED', 'Refunded'],
];

const STYLES: Record<PaymentViewStatus, string> = {
  SUCCESS: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  FAILED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-200 bg-slate-100 text-slate-600',
  EXPIRED: 'border-slate-200 bg-slate-100 text-slate-600',
  REFUNDED: 'border-violet-200 bg-violet-50 text-violet-700',
};

export function PaymentStatusBadge({ status }: { status: PaymentViewStatus }) {
  return (
    <Badge variant="outline" className={cn('font-medium', STYLES[status])}>
      {PAYMENT_STATUS_OPTIONS.find(([value]) => value === status)?.[1] ?? status}
    </Badge>
  );
}
