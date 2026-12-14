'use client';

import Link from 'next/link';
import { useState } from 'react';
import { RoleBadge, StatusBadge } from '@/components/dashboard/Badges';
import { DetailDialog, DetailSection } from '@/components/dashboard/DetailDialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, apiRequest } from '@/lib/api';
import type { AdminUser } from '@/lib/api-types';
import { formatDateTime, formatPhone } from '@/lib/format';

interface Props {
  user: AdminUser;
  isSelf: boolean;
  onClose: () => void;
  onUpdated: (user: AdminUser) => void;
}

export function UserDetailDialog({ user, isSelf, onClose, onUpdated }: Props) {
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeStatus = async (status: AdminUser['status']) => {
    if (status !== 'ACTIVE' && reason.trim().length < 3) {
      setError('Give a reason of at least 3 characters.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const updated = await apiRequest<AdminUser>(`/admin/users/${user._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
      });
      setReason('');
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The account status could not be updated.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DetailDialog title="User details" onClose={onClose}>
      <DetailSection
        title="Account"
        items={[
          ['Name', user.name],
          ['Email', user.email],
          ['Phone', formatPhone(user.phone)],
          ['Role', <RoleBadge key="role" role={user.role} />],
          ['Status', <StatusBadge key="status" status={user.status} />],
          ...(user.statusReason ? [['Status reason', user.statusReason] as [string, string]] : []),
          ['Registered', formatDateTime(user.createdAt)],
          ['Last login', user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never'],
        ]}
      />

      {user.role === 'OPERATOR' ? (
        <section className="space-y-2">
          <DetailSection
            title="Branch assignment"
            items={[
              ['Branch', user.branch ? `${user.branch.name} (${user.branch.branchCode})` : 'Unassigned'],
              ['Assigned', user.branchAssignedAt ? formatDateTime(user.branchAssignedAt) : '—'],
            ]}
          />
          <Link
            href={`/dashboard/admin/operators/${user._id}`}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Manage operator and branch
          </Link>
        </section>
      ) : null}

      <section className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Access</h3>
        {isSelf ? (
          <p className="text-sm text-slate-500">
            This is your own account. Its access cannot be changed here, so you cannot lock yourself out.
          </p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="status-reason">Reason (required to suspend or deactivate)</Label>
              <Textarea
                id="status-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {user.status !== 'ACTIVE' ? (
                <Button
                  type="button"
                  disabled={isSaving}
                  onClick={() => changeStatus('ACTIVE')}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Reactivate
                </Button>
              ) : null}
              {user.status !== 'SUSPENDED' ? (
                <Button type="button" variant="outline" disabled={isSaving} onClick={() => changeStatus('SUSPENDED')}>
                  Suspend
                </Button>
              ) : null}
              {user.status !== 'DEACTIVATED' ? (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isSaving}
                  onClick={() => changeStatus('DEACTIVATED')}
                >
                  Deactivate
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-slate-500">
              Suspending or deactivating signs the user out immediately. Roles are fixed: create staff through
              Operators.
            </p>
          </>
        )}
        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
      </section>
    </DetailDialog>
  );
}
