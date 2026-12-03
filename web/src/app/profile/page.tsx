import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SiteNavbar } from "@/components/layout/site-navbar";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Your profile | Railway Express",
  description: "Manage the photo and details shown on your account.",
};

const roleLabels: Record<string, string> = {
  PASSENGER: "Passenger",
  OPERATOR: "Operator",
  ADMIN: "Administrator",
};

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteNavbar />

      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Suspense fallback={<ProfileFallback />}>
          <ProfileContent />
        </Suspense>
      </main>
    </div>
  );
}

async function ProfileContent() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const { user } = session;
  const roleLabel = roleLabels[user.role ?? ""] ?? "Passenger";

  return (
    <>
      <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
        Your account
      </span>

      <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        Your profile
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        Keep your account photo up to date. It appears wherever your profile is
        shown across Railway Express.
      </p>

      <section
        aria-labelledby="profile-photo-heading"
        className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        <h2
          id="profile-photo-heading"
          className="text-lg font-semibold text-foreground"
        >
          Profile photo
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Photos you upload are stored securely and used only for your account.
        </p>

        <div className="mt-6">
          <AvatarUploader name={user.name} image={user.image} />
        </div>
      </section>

      <section
        aria-labelledby="account-details-heading"
        className="mt-6 rounded-3xl border border-border bg-card p-6 sm:p-8"
      >
        <h2
          id="account-details-heading"
          className="text-lg font-semibold text-foreground"
        >
          Account details
        </h2>

        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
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
    </>
  );
}

function ProfileFallback() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-6 w-24 rounded-full bg-muted" />
      <div className="mt-5 h-9 w-52 rounded-lg bg-muted" />
      <div className="mt-4 h-4 w-full max-w-md rounded bg-muted" />
      <div className="mt-8 h-44 rounded-3xl border border-border bg-card" />
      <div className="mt-6 h-52 rounded-3xl border border-border bg-card" />
    </div>
  );
}
