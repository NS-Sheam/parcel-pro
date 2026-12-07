import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { requireRole } from "@/lib/session";

// This route always reads the live session, so it cannot prerender a static shell.
export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("ADMIN");

  return (
    <DashboardShell user={user} role="ADMIN">
      {children}
    </DashboardShell>
  );
}
