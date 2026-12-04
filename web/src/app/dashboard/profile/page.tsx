import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DashboardFallback } from "@/components/dashboard/dashboard-fallback";
import { getRoleLabel } from "@/components/dashboard/dashboard-role";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Your profile | Railway Express",
  description: "Manage the photo and details shown on your account.",
};

export default function DashboardProfilePage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardProfileContent />
    </Suspense>
  );
}

async function DashboardProfileContent() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const { user } = session;
  const roleLabel = getRoleLabel(user.role);

  const dashboardUser = {
    name: user.name,
    email: user.email,
    image: user.image,
    role: user.role,
  };

  return (
    <DashboardShell user={dashboardUser} title="Profile Settings">
      <div className="flex flex-col gap-6">
        <section
          aria-labelledby="profile-heading"
          className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          <span className="inline-flex items-center rounded-full border border-primary/15 bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground">
            Your account
          </span>

          <h1
            id="profile-heading"
            className="mt-4 text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl"
          >
            Your profile
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Keep your account photo up to date. It appears wherever your profile
            is shown across Railway Express.
          </p>
        </section>

        <section
          aria-labelledby="profile-photo-heading"
          className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          <h2
            id="profile-photo-heading"
            className="text-lg font-semibold text-foreground"
          >
            Profile photo
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Photos you upload are stored securely and used only for your
            account.
          </p>

          <div className="mt-6">
            <AvatarUploader name={user.name} image={user.image} />
          </div>
        </section>

        <section
          aria-labelledby="account-details-heading"
          className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          <h2
            id="account-details-heading"
            className="text-lg font-semibold text-foreground"
          >
            Account details
          </h2>

          <dl className="mt-5 grid gap-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Full name
              </dt>
              <dd className="mt-1 text-sm font-medium break-words text-foreground">
                {user.name}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Email address
              </dt>
              <dd className="mt-1 text-sm font-medium break-all text-foreground">
                {user.email}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Account type
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {roleLabel}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </DashboardShell>
  );
}
