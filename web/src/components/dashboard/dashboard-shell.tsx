"use client";

import { ChevronRight, Home } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";

import { getRolePortalLabel } from "@/components/dashboard/dashboard-role";
import {
  DashboardSidebar,
  type DashboardUser,
} from "@/components/dashboard/dashboard-sidebar";
import { UserAvatar } from "@/components/profile/user-avatar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

type DashboardShellProps = {
  user: DashboardUser;
  /** Optional: দিলে pathname-এর title-কে override করবে */
  title?: string;
  children: ReactNode;
};

// যত specific path আগে, তত ভালো (উপরে specific, নিচে general)
const pageTitles: { href: string; title: string }[] = [
  { href: "/dashboard/profile", title: "Profile Settings" },
  { href: "/admin/users", title: "Users" },
  { href: "/dashboard", title: "Dashboard Overview" },
];

function getPageTitle(pathname: string) {
  const match = pageTitles.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  return match?.title ?? "Dashboard";
}

export function DashboardShell({ user, title, children }: DashboardShellProps) {
  const pathname = usePathname();
  const portalLabel = getRolePortalLabel(user.role);
  const pageTitle = title ?? getPageTitle(pathname);

  return (
    <TooltipProvider>
      <SidebarProvider>
        <DashboardSidebar user={user} />

        <SidebarInset className="relative min-w-0 overflow-hidden">
          {/* ───────── Background decoration ───────── */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-primary/[0.04] via-background to-background"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 -right-24 -z-10 size-96 rounded-full bg-primary/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -left-32 -z-10 size-80 rounded-full bg-brand-strong/10 blur-3xl"
          />

          {/* ───────── Header ───────── */}
          <header className="sticky top-0 z-30 border-b border-border/60 bg-card/75 backdrop-blur-xl supports-[backdrop-filter]:bg-card/60">
            {/* top accent line */}
            <div
              aria-hidden="true"
              className="h-0.5 w-full bg-gradient-to-r from-primary via-brand-strong to-primary/20"
            />

            <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <SidebarTrigger className="-ml-1 size-10 shrink-0 rounded-xl border border-border/70 bg-card shadow-xs transition-all hover:border-primary/30 hover:bg-primary/5 hover:text-primary" />

                <div className="min-w-0">
                  <div className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-primary uppercase">
                      <span className="relative flex size-1.5">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                        <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                      </span>
                      {portalLabel}
                    </span>
                    <ChevronRight
                      className="size-3 shrink-0 text-muted-foreground/60"
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-foreground/70">
                      {user.name}
                    </span>
                  </div>

                  <h1 className="truncate font-heading text-base font-extrabold tracking-tight text-foreground sm:text-xl">
                    {pageTitle}
                  </h1>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/"
                  className="group inline-flex h-10 items-center gap-2 rounded-xl border border-border/70 bg-card px-3 text-xs font-semibold text-foreground shadow-xs transition-all hover:border-primary/30 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none sm:text-sm"
                >
                  <Home
                    className="size-4 text-muted-foreground transition-colors group-hover:text-primary"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Home</span>
                </Link>

                <Link
                  href="/dashboard/profile"
                  aria-label="Open your profile"
                  className="group inline-flex h-10 min-w-0 items-center gap-2 rounded-xl border border-border/70 bg-card py-1 pr-3 pl-1.5 text-sm font-semibold text-foreground shadow-xs transition-all hover:border-primary/30 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <UserAvatar
                    name={user.name}
                    image={user.image}
                    className="size-7 text-[10px] ring-2 ring-primary/20 transition-all group-hover:ring-primary/40"
                  />
                  <span className="hidden max-w-28 truncate md:inline">
                    {user.name}
                  </span>
                </Link>
              </div>
            </div>
          </header>

          {/* ───────── Page content ───────── */}
          <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
