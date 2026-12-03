import { ArrowRight, Home, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Dashboard | Railway Express",
  description: "Manage your Railway Express account and bookings.",
};

const roleLabels: Record<string, string> = {
  PASSENGER: "Passenger",
  OPERATOR: "Operator",
  ADMIN: "Administrator",
};

function formatMemberSince(value: Date | string | null | undefined) {
  if (!value) {
    return "Recently joined";
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently joined";
  }

  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const { user } = session;
  const firstName = user.name.trim().split(/\s+/)[0] || "traveller";
  const roleLabel = roleLabels[user.role ?? ""] ?? "Passenger";
  const memberSinceLabel = formatMemberSince(user.createdAt);

  const dashboardUser = {
    name: user.name,
    email: user.email,
    image: user.image,
    role: user.role,
  };

  return (
    <DashboardShell user={dashboardUser}>
      <div className="flex flex-col gap-6">
        <section
          aria-labelledby="dashboard-heading"
          className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          <span className="inline-flex items-center rounded-full border border-primary/15 bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground">
            {roleLabel} dashboard
          </span>

          <h1
            id="dashboard-heading"
            className="mt-4 text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl"
          >
            Welcome back, {firstName}.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Your Railway Express account is ready. Keep your profile photo
            current and review your account details whenever your plans change.
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <section
            aria-labelledby="account-heading"
            className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
          >
            <div className="flex items-center gap-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
              Your account
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
            </div>

            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
              <UserAvatar
                name={user.name}
                image={user.image}
                className="size-20 text-xl"
              />

              <div className="min-w-0">
                <h2
                  id="account-heading"
                  className="text-xl font-bold tracking-tight break-words text-foreground"
                >
                  {user.name}
                </h2>
                <p className="mt-1 text-sm break-all text-muted-foreground">
                  {user.email}
                </p>
                <span className="mt-3 inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                  {roleLabel}
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Button
                render={<Link href="/profile" />}
                nativeButton={false}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-md hover:shadow-primary/25 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none active:scale-95"
              >
                Manage profile
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                render={<Link href="/" />}
                nativeButton={false}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
              >
                Railway Express home
                <Home className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </section>

          <section
            aria-labelledby="quick-links-heading"
            className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
          >
            <h2
              id="quick-links-heading"
              className="text-lg font-semibold text-foreground"
            >
              Quick links
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Jump straight to the part of your account you need.
            </p>

            <ul className="mt-5 space-y-1">
              <li>
                <Link
                  href="/profile"
                  className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <UserRound className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      Your profile
                      <ArrowRight
                        className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">
                      Update your account photo and details.
                    </span>
                  </span>
                </Link>
              </li>

              <li>
                <Link
                  href="/"
                  className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <Home className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      Railway Express home
                      <ArrowRight
                        className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">
                      Browse the Railway Express website for routes and services.
                    </span>
                  </span>
                </Link>
              </li>
            </ul>
          </section>
        </div>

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

          <dl className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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

            <div>
              <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Member since
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {memberSinceLabel}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </DashboardShell>
  );
}

function DashboardFallback() {
  return (
    <div className="min-h-svh bg-background" aria-busy="true">
      <div className="hidden md:block">
        <aside className="fixed inset-y-0 left-0 z-10 flex w-64 flex-col border-r border-border bg-sidebar p-4">
          <div className="h-12 w-full animate-pulse rounded-lg bg-muted" />
          <div className="mt-6 space-y-2">
            <div className="h-10 animate-pulse rounded-lg bg-muted" />
            <div className="h-10 animate-pulse rounded-lg bg-muted" />
          </div>
        </aside>

        <div className="md:pl-64">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-card px-4 backdrop-blur-xl sm:px-6">
            <div className="h-8 w-8 animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          </header>

          <div className="flex min-h-[60vh] flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            <div className="h-40 animate-pulse rounded-3xl border border-border bg-card" />
            <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
              <div className="h-56 animate-pulse rounded-3xl border border-border bg-card" />
              <div className="h-56 animate-pulse rounded-3xl border border-border bg-card" />
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 lg:p-8 md:hidden">
        <div className="h-10 w-36 animate-pulse rounded-lg bg-muted" />
        <div className="mt-6 h-40 animate-pulse rounded-3xl border border-border bg-card" />
      </div>
    </div>
  );
}
