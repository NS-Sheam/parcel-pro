import { redirect } from "next/navigation";
import { dashboardPathForRole } from "@/lib/roles";
import { getSessionUser } from "@/lib/session";

// This route always reads the live session, so it cannot prerender a static shell.
export const instant = false;

export default async function DashboardEntryPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login?reason=session-required");
  }

  if (user.status !== "ACTIVE") {
    redirect("/login?reason=account-inactive");
  }

  redirect(dashboardPathForRole(user.role));
}
