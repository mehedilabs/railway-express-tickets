"use client";

import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import Link from "next/link";
import { type ReactNode } from "react";

import { DashboardSidebar, type DashboardUser } from "@/components/dashboard/dashboard-sidebar";
import { UserAvatar } from "@/components/profile/user-avatar";

type DashboardShellProps = {
  user: DashboardUser;
  children: ReactNode;
};

export function DashboardShell({ user, children }: DashboardShellProps) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <DashboardSidebar user={user} />

        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border/70 bg-card/80 px-4 backdrop-blur-xl sm:px-6">
            <SidebarTrigger className="-ml-1 size-10" />
            <Separator orientation="vertical" className="h-5" />

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                Dashboard
              </p>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                Your Railway Express account
              </p>
            </div>

            <Link
              href="/profile"
              className="ml-auto inline-flex min-h-10 min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-2.5 pr-3 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
            >
              <UserAvatar
                name={user.name}
                image={user.image}
                className="size-8 text-xs"
              />
              <span className="hidden max-w-32 truncate sm:inline">{user.name}</span>
            </Link>
          </header>

          <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
