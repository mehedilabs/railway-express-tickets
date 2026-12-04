import {
  ArrowRight,
  CalendarDays,
  Home,
  Mail,
  ShieldCheck,
  Sparkles,
  TrainFront,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AdminDashboardOverview } from "@/components/admin/admin-dashboard-overview";
import { getRoleLabel } from "@/components/dashboard/dashboard-role";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Dashboard | Railway Express",
  description: "Manage your Railway Express account and bookings.",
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

function ContentSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
      <div className="h-48 rounded-3xl bg-muted" />
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="h-64 rounded-3xl bg-muted" />
        <div className="h-64 rounded-3xl bg-muted" />
      </div>
      <div className="h-40 rounded-3xl bg-muted" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  const { user } = session;

  if (user.role === "ADMIN") {
    return (
      <AdminDashboardOverview
        name={user.name}
        email={user.email}
        image={user.image}
      />
    );
  }

  const firstName = user.name.trim().split(/\s+/)[0] || "traveller";
  const roleLabel = getRoleLabel(user.role);
  const memberSinceLabel = formatMemberSince(user.createdAt);

  const details = [
    { label: "Full name", value: user.name, icon: UserRound },
    { label: "Email address", value: user.email, icon: Mail },
    { label: "Account type", value: roleLabel, icon: ShieldCheck },
    { label: "Member since", value: memberSinceLabel, icon: CalendarDays },
  ];

  const quickLinks = [
    {
      href: "/dashboard/profile",
      title: "Your profile",
      description: "Update your account photo and details.",
      icon: UserRound,
    },
    {
      href: "/",
      title: "Railway Express home",
      description: "Browse the website for routes and services.",
      icon: Home,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* ───────── Hero ───────── */}
      <section
        aria-labelledby="dashboard-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/12 via-card to-brand-strong/10 p-6 shadow-sm sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-primary/15 blur-3xl"
        />
        <TrainFront
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 size-44 -rotate-6 text-primary/[0.07] sm:size-56"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-xs backdrop-blur">
            <Sparkles className="size-3.5" aria-hidden="true" />
            {roleLabel} dashboard
          </span>

          <h1
            id="dashboard-heading"
            className="mt-4 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            Welcome back,{" "}
            <span className="bg-gradient-to-r from-primary to-brand-strong bg-clip-text text-transparent">
              {firstName}
            </span>
            .
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Your Railway Express account is ready. Keep your profile photo
            current and review your account details whenever your plans change.
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* ───────── Account card ───────── */}
        <section
          aria-labelledby="account-heading"
          className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-8"
        >
          <div className="flex items-center gap-3 text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
            <span
              className="h-px flex-1 bg-gradient-to-r from-transparent to-border"
              aria-hidden="true"
            />
            Your account
            <span
              className="h-px flex-1 bg-gradient-to-l from-transparent to-border"
              aria-hidden="true"
            />
          </div>

          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative w-fit shrink-0">
              <UserAvatar
                name={user.name}
                image={user.image}
                className="size-24 text-2xl ring-4 ring-primary/15 ring-offset-2 ring-offset-card"
              />
              <span
                aria-hidden="true"
                className="absolute right-1 bottom-1 size-4 rounded-full border-[3px] border-card bg-emerald-500"
              />
            </div>

            <div className="min-w-0">
              <h2
                id="account-heading"
                className="font-heading text-xl font-extrabold tracking-tight break-words text-foreground"
              >
                {user.name}
              </h2>
              <p className="mt-1 text-sm break-all text-muted-foreground">
                {user.email}
              </p>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                {roleLabel}
              </span>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              render={<Link href="/dashboard/profile" />}
              nativeButton={false}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-brand-strong px-5 text-sm font-bold text-primary-foreground shadow-md shadow-primary/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none active:scale-95"
            >
              Manage profile
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              render={<Link href="/" />}
              nativeButton={false}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/30 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
            >
              Railway Express home
              <Home className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </section>

        {/* ───────── Quick links ───────── */}
        <section
          aria-labelledby="quick-links-heading"
          className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-8"
        >
          <h2
            id="quick-links-heading"
            className="font-heading text-lg font-bold text-foreground"
          >
            Quick links
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Jump straight to the part of your account you need.
          </p>

          <ul className="mt-5 space-y-2">
            {quickLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="group flex items-center gap-3 rounded-2xl border border-transparent p-3 transition-all hover:border-primary/20 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground transition-all group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-md group-hover:shadow-primary/30">
                    <link.icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">
                      {link.title}
                    </span>
                    <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">
                      {link.description}
                    </span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* ───────── Account details ───────── */}
      <section
        aria-labelledby="account-details-heading"
        className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-8"
      >
        <h2
          id="account-details-heading"
          className="font-heading text-lg font-bold text-foreground"
        >
          Account details
        </h2>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {details.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-border/60 bg-muted/40 p-4 transition-colors hover:border-primary/20 hover:bg-primary/5"
            >
              <dt className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <item.icon className="size-3.5" aria-hidden="true" />
                </span>
                {item.label}
              </dt>
              <dd className="mt-2.5 text-sm font-semibold break-words text-foreground">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
