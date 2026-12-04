import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminUsersClient } from "@/components/admin/admin-users-client";
import { requireAdminSession } from "@/lib/admin";
import { fetchAdminUsers } from "@/lib/admin-users-server";
import type { AdminUser } from "@/lib/admin-types";

export const metadata: Metadata = {
  title: "Users | Railway Express",
  description: "Review registered Railway Express accounts and manage roles.",
};

function ContentSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
      <div className="h-24 rounded-3xl bg-muted" />
      <div className="h-96 rounded-3xl bg-muted" />
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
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
    <AdminUsersClient
      initialUsers={users}
      initialTruncated={truncated}
      initialError={loadError}
      currentUserId={session.user.id}
    />
  );
}
