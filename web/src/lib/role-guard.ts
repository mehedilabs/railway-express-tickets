import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { normalizeUserRole, type UserRole } from "@/lib/roles";

/**
 * Requires a signed-in session whose current role is one of `roles`.
 * Unauthenticated visitors are sent to the login page; signed-in users
 * without an allowed role are sent back to their dashboard.
 */
export async function requireRoleSession(...roles: UserRole[]) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  if (!roles.includes(normalizeUserRole(session.user.role))) {
    redirect("/dashboard");
  }

  return session;
}
