import {
  ArrowRight,
  CalendarCheck,
  MapPinned,
  Ticket,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SiteNavbar } from "@/components/layout/site-navbar";
import { UserAvatar } from "@/components/profile/user-avatar";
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

const quickLinks = [
  {
    href: "/search",
    label: "Find a train",
    description: "Search routes and schedules across Bangladesh.",
    icon: MapPinned,
  },
  {
    href: "/bookings",
    label: "My bookings",
    description: "Review your tickets and journey details.",
    icon: Ticket,
  },
  {
    href: "/profile",
    label: "Your profile",
    description: "Update your account photo and details.",
    icon: UserRound,
  },
] as const;

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteNavbar />

      <main className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 -left-40 size-[26rem] rounded-full bg-secondary/70 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -bottom-40 size-[26rem] rounded-full bg-secondary/50 blur-3xl"
        />

        <div className="relative mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <Suspense fallback={<DashboardFallback />}>
            <DashboardContent />
          </Suspense>
        </div>
      </main>
    </div>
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

  return (
    <>
      <span className="inline-flex items-center rounded-full border border-primary/15 bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground">
        {roleLabel} dashboard
      </span>

      <h1 className="mt-5 text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl">
        Welcome back, {firstName}.
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
        Your account, bookings, and next journey are all in one place.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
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
            <Link
              href="/profile"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-md hover:shadow-primary/25 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none active:scale-95"
            >
              Manage profile
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/search"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
            >
              Find trains
            </Link>
          </div>
        </section>

        <section
          aria-labelledby="quick-links-heading"
          className="rounded-3xl border border-border bg-card p-6 sm:p-8"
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
            {quickLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <link.icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      {link.label}
                      <ArrowRight
                        className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">
                      {link.description}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section
        aria-labelledby="journey-heading"
        className="mt-6 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary via-primary to-brand-strong p-6 text-primary-foreground shadow-lg shadow-primary/15 sm:p-8"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide uppercase">
              <CalendarCheck className="size-4" aria-hidden="true" />
              Ready when you are
            </span>
            <h2
              id="journey-heading"
              className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl"
            >
              Plan your next journey.
            </h2>
            <p className="mt-2 text-sm leading-6 text-primary-foreground/80">
              Search available trains, compare departure times, and book your
              seat in a few steps.
            </p>
          </div>

          <Link
            href="/search"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-card px-5 text-sm font-bold text-foreground shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-primary focus-visible:outline-none active:scale-95"
          >
            Search trains
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}

function DashboardFallback() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-6 w-36 rounded-full bg-muted" />
      <div className="mt-6 h-10 w-80 max-w-full rounded-lg bg-muted" />
      <div className="mt-4 h-4 w-full max-w-xl rounded bg-muted" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="h-64 rounded-3xl border border-border bg-card" />
        <div className="h-64 rounded-3xl border border-border bg-card" />
      </div>
      <div className="mt-6 h-44 rounded-3xl border border-border bg-card" />
    </div>
  );
}
