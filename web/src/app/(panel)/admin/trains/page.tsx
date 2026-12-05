import type { Metadata } from "next";
import { Suspense } from "react";

import {
  TrainApprovalsClient,
  TrainApprovalsSkeleton,
} from "@/components/admin/train-approvals-client";
import { requireAdminSession } from "@/lib/admin";
import { fetchPendingTrains } from "@/lib/trains-server";
import type { Train } from "@/lib/train-types";

export const metadata: Metadata = {
  title: "Train approvals | Railway Express",
  description: "Review and approve trains submitted by operators.",
};

export default function AdminTrainsPage() {
  return (
    <Suspense fallback={<TrainApprovalsSkeleton />}>
      <AdminTrainsContent />
    </Suspense>
  );
}

async function AdminTrainsContent() {
  await requireAdminSession();

  let trains: Train[] = [];
  let loadError: string | null = null;

  try {
    trains = await fetchPendingTrains();
  } catch {
    loadError = "We couldn't load pending trains right now. Please try again.";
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
      <TrainApprovalsClient initialTrains={trains} />
    </>
  );
}
