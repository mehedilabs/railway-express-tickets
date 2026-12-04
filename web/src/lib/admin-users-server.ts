import "server-only";

import { headers } from "next/headers";

import type { AdminUser } from "@/lib/admin-types";
import { getApiBaseUrl } from "@/lib/api-base";
import { auth } from "@/lib/auth";

export type AdminUserList = {
  users: AdminUser[];
  truncated: boolean;
};

export async function fetchAdminUsers(
  query: string,
): Promise<AdminUserList> {
  const { token } = await auth.api.getToken({
    headers: await headers(),
  });

  const response = await fetch(
    `${getApiBaseUrl()}/api/v1/admin/users?query=${encodeURIComponent(query)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error("The users endpoint did not return a successful response.");
  }

  const payload: unknown = await response.json();

  if (
    !payload ||
    typeof payload !== "object" ||
    !Array.isArray((payload as { users?: unknown }).users) ||
    typeof (payload as { truncated?: unknown }).truncated !== "boolean"
  ) {
    throw new Error("The users endpoint returned an unexpected response.");
  }

  return payload as AdminUserList;
}
