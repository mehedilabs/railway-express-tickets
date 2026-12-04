import { ArrowRight, ShieldCheck, Sparkles, Users } from "lucide-react";
import Link from "next/link";

import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";

type AdminDashboardOverviewProps = {
  name: string;
  email: string;
  image?: string | null;
};

export function AdminDashboardOverview({
  name,
  email,
  image,
}: AdminDashboardOverviewProps) {
  const firstName = name.trim().split(/\s+/)[0] || "administrator";

  return (
    <div className="flex flex-col gap-6">
      {/* ───────── Hero ───────── */}
      <section
        aria-labelledby="admin-dashboard-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/12 via-card to-brand-strong/10 p-6 shadow-sm sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-primary/15 blur-3xl"
        />
        <ShieldCheck
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 size-44 -rotate-6 text-primary/[0.07] sm:size-56"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-xs backdrop-blur">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Administration
          </span>

          <h1
            id="admin-dashboard-heading"
            className="mt-4 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            Admin{" "}
            <span className="bg-gradient-to-r from-primary to-brand-strong bg-clip-text text-transparent">
              dashboard
            </span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Welcome back, {firstName}. Review registered Railway Express
            accounts and manage who can access the platform as a passenger,
            operator, or administrator.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              render={<Link href="/admin/users" />}
              nativeButton={false}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-brand-strong px-5 text-sm font-bold text-primary-foreground shadow-md shadow-primary/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none active:scale-95"
            >
              Manage users
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* ───────── User management card ───────── */}
        <section
          aria-labelledby="admin-tools-heading"
          className="group rounded-3xl border border-border/70 bg-card p-6 shadow-sm transition-all hover:border-primary/25 hover:shadow-md sm:p-8"
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-all group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-lg group-hover:shadow-primary/30">
            <Users className="size-5" aria-hidden="true" />
          </span>

          <h2
            id="admin-tools-heading"
            className="mt-4 font-heading text-lg font-bold text-foreground"
          >
            User management
          </h2>
          <p className="mt-1 text-sm leading-7 text-muted-foreground">
            Search every registered account by name or email, review its current
            role, and change access with an explicit confirmation. Self-role
            changes and removing the last administrator are blocked by the
            server.
          </p>

          <Link
            href="/admin/users"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-brand-strong focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none"
          >
            Open user management
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </section>

        {/* ───────── Signed in as ───────── */}
        <section
          aria-labelledby="admin-account-heading"
          className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-8"
        >
          <h2
            id="admin-account-heading"
            className="font-heading text-lg font-bold text-foreground"
          >
            Signed in as
          </h2>

          <div className="mt-5 flex items-center gap-4">
            <div className="relative shrink-0">
              <UserAvatar
                name={name}
                image={image}
                className="size-14 text-base ring-4 ring-primary/15 ring-offset-2 ring-offset-card"
              />
              <span
                aria-hidden="true"
                className="absolute right-0 bottom-0 size-3.5 rounded-full border-2 border-card bg-emerald-500"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">
                {name}
              </p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
          </div>

          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] font-bold tracking-wider text-primary uppercase">
            <ShieldCheck className="size-3" aria-hidden="true" />
            ADMIN
          </span>
        </section>
      </div>
    </div>
  );
}
