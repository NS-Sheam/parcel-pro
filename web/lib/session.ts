import { ObjectId } from "mongodb";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { getMongoDb } from "./mongodb";
import {
  AppRole,
  AppUserStatus,
  dashboardPathForRole,
  isAppRole,
  isAppUserStatus,
} from "./roles";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  phone: string | null;
  role: AppRole;
  status: AppUserStatus;
  branchId: string | null;
}

const toIdString = (value: unknown): string | null => {
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  if (value instanceof ObjectId) {
    return value.toHexString();
  }
  return null;
};

/**
 * Reads the authoritative application user from MongoDB. Better Auth confirms the
 * session; the role, status, and branch are then read from the live user document so
 * a stale JWT or cached session payload can never grant elevated access.
 */
const findLiveUser = async (userId: string): Promise<Record<string, unknown> | null> => {
  const ids: unknown[] = [userId];
  if (ObjectId.isValid(userId)) {
    ids.push(new ObjectId(userId));
  }

  return getMongoDb()
    .collection("users")
    .findOne({ _id: { $in: ids } as never });
};

/**
 * Loads the live Better Auth session and normalises the application-owned fields.
 * Role, status, and branch changes are reflected without relying on client values.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return null;
  }

  const user = await findLiveUser(String(session.user.id));

  if (!user) {
    return null;
  }

  if (!isAppRole(user.role)) {
    return null;
  }

  return {
    id: String(user._id),
    name: typeof user.name === "string" ? user.name : "",
    email: typeof user.email === "string" ? user.email : "",
    image: typeof user.image === "string" ? user.image : null,
    phone: typeof user.phone === "string" ? user.phone : null,
    role: user.role,
    status: isAppUserStatus(user.status) ? user.status : "ACTIVE",
    branchId: toIdString(user.branchId),
  };
});

/**
 * Server-side route guard for dashboard layouts. This is independent of the
 * optimistic proxy check and is backed by the Express API's own authorization.
 */
export const requireRole = async (role: AppRole): Promise<SessionUser> => {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login?reason=session-expired");
  }

  if (user.status !== "ACTIVE") {
    redirect("/login?reason=account-inactive");
  }

  if (user.role !== role) {
    redirect(dashboardPathForRole(user.role));
  }

  if (role === "OPERATOR" && !user.branchId) {
    redirect("/unauthorized?reason=no-branch");
  }

  return user;
};
