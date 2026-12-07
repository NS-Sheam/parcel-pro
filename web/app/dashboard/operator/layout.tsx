import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { requireRole } from "@/lib/session";

// This route always reads the live session, so it cannot prerender a static shell.
export const instant = false;

export default async function OperatorLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("OPERATOR");

  return (
    <DashboardShell user={user} role="OPERATOR">
      {children}
    </DashboardShell>
  );
}
