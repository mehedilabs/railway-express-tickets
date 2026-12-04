import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminUsersClient } from "@/components/admin/admin-users-client";
import { DashboardFallback } from "@/components/dashboard/dashboard-fallback";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { requireAdminSession } from "@/lib/admin";
import { fetchAdminUsers } from "@/lib/admin-users-server";
import type { AdminUser } from "@/lib/admin-types";

export const metadata: Metadata = {
  title: "Users | Railway Express",
  description: "Review registered Railway Express accounts and manage roles.",
};

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <AdminUsersContent />
    </Suspense>
  );
}

async function AdminUsersContent() {
  const session = await requireAdminSession();

  let users: AdminUser[] = [];
  let truncated = false;
  let loadError: string | null = null;

  try {
    const result = await fetchAdminUsers("");
    users = result.users;
    truncated = result.truncated;
  } catch {
    loadError = "We couldn't load users right now. Please try again.";
  }

  return (
    <DashboardShell
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
        role: session.user.role,
      }}
      title="Users"
    >
      <AdminUsersClient
        initialUsers={users}
        initialTruncated={truncated}
        initialError={loadError}
        currentUserId={session.user.id}
      />
    </DashboardShell>
  );
}
