import { Suspense } from 'react';
import { TableSkeleton } from '@/components/dashboard/DataTable';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { requireRole } from '@/lib/session';
import { UserList } from './UserList';

export const instant = false;

export default async function AdminUsersPage() {
  const admin = await requireRole('ADMIN');

  return (
    <div>
      <PageHeader title="User management" description="Every account on the platform and whether it can sign in." />
      <Suspense fallback={<TableSkeleton />}>
        <UserList currentUserId={admin.id} />
      </Suspense>
    </div>
  );
}
