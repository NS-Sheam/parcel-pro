import { Badge } from '@/components/ui/badge';
import type { AppRole } from '@/lib/roles';
import { cn } from '@/lib/utils';

export type Status = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'INACTIVE';

const STATUS_STYLES: Record<Status, string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  SUSPENDED: 'border-amber-200 bg-amber-50 text-amber-700',
  DEACTIVATED: 'border-rose-200 bg-rose-50 text-rose-700',
  INACTIVE: 'border-rose-200 bg-rose-50 text-rose-700',
};

const STATUS_LABELS: Record<Status, string> = {
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  DEACTIVATED: 'Deactivated',
  INACTIVE: 'Inactive',
};

const ROLE_STYLES: Record<AppRole, string> = {
  ADMIN: 'border-violet-200 bg-violet-50 text-violet-700',
  OPERATOR: 'border-sky-200 bg-sky-50 text-sky-700',
  CUSTOMER: 'border-slate-200 bg-slate-100 text-slate-700',
};

const ROLE_LABELS: Record<AppRole, string> = {
  ADMIN: 'Admin',
  OPERATOR: 'Operator',
  CUSTOMER: 'Customer',
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge variant="outline" className={cn('font-medium', STATUS_STYLES[status])}>
      <span
        className={cn(
          'size-1.5 rounded-full',
          status === 'ACTIVE' && 'bg-emerald-500',
          status === 'SUSPENDED' && 'bg-amber-500',
          status === 'DEACTIVATED' && 'bg-rose-500'
        )}
        aria-hidden="true"
      />
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: AppRole }) {
  return (
    <Badge variant="outline" className={cn('font-medium', ROLE_STYLES[role])}>
      {ROLE_LABELS[role]}
    </Badge>
  );
}
