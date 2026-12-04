import { ArrowRight, ShieldCheck, Users } from "lucide-react";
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
      <section
        aria-labelledby="admin-dashboard-heading"
        className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          Administration
        </span>

        <h1
          id="admin-dashboard-heading"
          className="mt-4 text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl"
        >
          Admin dashboard
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
          Welcome back, {firstName}. Review registered Railway Express accounts
          and manage who can access the platform as a passenger, operator, or
          administrator.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            render={<Link href="/admin/users" />}
            nativeButton={false}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-md hover:shadow-primary/25 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none active:scale-95"
          >
            Manage users
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section
          aria-labelledby="admin-tools-heading"
          className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Users className="size-5" aria-hidden="true" />
          </span>

          <h2
            id="admin-tools-heading"
            className="mt-4 text-lg font-semibold text-foreground"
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
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>

        <section
          aria-labelledby="admin-account-heading"
          className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          <h2
            id="admin-account-heading"
            className="text-lg font-semibold text-foreground"
          >
            Signed in as
          </h2>

          <div className="mt-5 flex items-center gap-3">
            <UserAvatar
              name={name}
              image={image}
              className="size-12 text-sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {name}
              </p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
          </div>

          <span className="mt-5 inline-flex items-center gap-1 rounded-full border border-primary/15 bg-secondary px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-secondary-foreground uppercase">
            <ShieldCheck className="size-3" aria-hidden="true" />
            ADMIN
          </span>
        </section>
      </div>
    </div>
  );
}
