"use client";

import { ChevronRight, Home } from "lucide-react";
import Link from "next/link";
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
  title?: string;
  children: ReactNode;
};

export function DashboardShell({
  user,
  title = "Dashboard Overview",
  children,
}: DashboardShellProps) {
  const portalLabel = getRolePortalLabel(user.role);

  return (
    <TooltipProvider>
      <SidebarProvider>
        <DashboardSidebar user={user} />

        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-30 flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-card/85 px-4 py-2 backdrop-blur-xl sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <SidebarTrigger className="-ml-1 size-9 shrink-0 rounded-xl border border-border bg-card shadow-xs hover:bg-muted" />

              <div className="min-w-0">
                <div className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-secondary px-2 py-0.5 text-[10px] font-bold tracking-wider text-secondary-foreground uppercase">
                    <span
                      className="size-1.5 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                    {portalLabel}
                  </span>
                  <ChevronRight
                    className="size-3 shrink-0 text-muted-foreground/70"
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-foreground/80">
                    {user.name}
                  </span>
                </div>

                <p className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                  {title}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none sm:text-sm"
              >
                <Home
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Home</span>
              </Link>

              <Link
                href="/dashboard/profile"
                aria-label="Open your profile"
                className="inline-flex h-9 min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-2 pr-2.5 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
              >
                <UserAvatar
                  name={user.name}
                  image={user.image}
                  className="size-6 text-[10px]"
                />
                <span className="hidden max-w-28 truncate md:inline">
                  {user.name}
                </span>
              </Link>
            </div>
          </header>

          <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
