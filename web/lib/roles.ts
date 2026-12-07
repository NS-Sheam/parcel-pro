export type AppRole = "ADMIN" | "OPERATOR" | "CUSTOMER";
export type AppUserStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

export const ROLE_LABELS: Record<AppRole, string> = {
  ADMIN: "Admin",
  OPERATOR: "Branch Operator",
  CUSTOMER: "Customer",
};

export const DASHBOARD_PATHS: Record<AppRole, string> = {
  ADMIN: "/dashboard/admin",
  OPERATOR: "/dashboard/operator",
  CUSTOMER: "/dashboard/customer",
};

export const isAppRole = (value: unknown): value is AppRole => {
  return value === "ADMIN" || value === "OPERATOR" || value === "CUSTOMER";
};

export const isAppUserStatus = (value: unknown): value is AppUserStatus => {
  return value === "ACTIVE" || value === "SUSPENDED" || value === "DEACTIVATED";
};

export const dashboardPathForRole = (role: AppRole): string => {
  return DASHBOARD_PATHS[role];
};
