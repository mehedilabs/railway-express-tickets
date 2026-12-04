import "server-only";

import { auth } from "@/lib/auth";

export type AdminSession = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>;

export type AdminRequestGate =
  | { ok: true; session: AdminSession }
  | { ok: false; status: 401 | 403; error: string };

export async function requireAdminRequest(
  request: Request,
): Promise<AdminRequestGate> {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return {
      ok: false,
      status: 401,
      error: "You must be signed in to do that.",
    };
  }

  if (session.user.role !== "ADMIN") {
    return {
      ok: false,
      status: 403,
      error: "You do not have permission to do that.",
    };
  }

  return { ok: true, session };
}
