import type { Metadata } from "next";
import { Suspense } from "react";

import {
  TrainsManagerClient,
  TrainsManagerSkeleton,
} from "@/components/trains/trains-manager-client";
import { normalizeUserRole } from "@/lib/roles";
import { requireRoleSession } from "@/lib/role-guard";
import { fetchManageableTrains } from "@/lib/trains-server";
import type { Train } from "@/lib/train-types";

export const metadata: Metadata = {
  title: "My trains | Railway Express",
  description: "Add trains and track their approval status.",
};

export default function TrainsPage() {
  return (
    <Suspense fallback={<TrainsManagerSkeleton />}>
      <TrainsContent />
    </Suspense>
  );
}

async function TrainsContent() {
  const session = await requireRoleSession("OPERATOR", "ADMIN");

  let trains: Train[] = [];
  let loadError: string | null = null;

  try {
    trains = await fetchManageableTrains();
  } catch {
    loadError = "We couldn't load trains right now. Please try again.";
  }

  return (
    <>
      {loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
        >
          {loadError}
        </p>
      ) : null}
      <TrainsManagerClient
        initialTrains={trains}
        currentUserId={session.user.id}
        isAdmin={normalizeUserRole(session.user.role) === "ADMIN"}
      />
    </>
  );
}
