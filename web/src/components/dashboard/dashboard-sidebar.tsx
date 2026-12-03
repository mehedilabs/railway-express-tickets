"use client";

import { Home, LayoutDashboard, LogOut, TrainFront, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { SignOutAlertDialog } from "@/components/layout/sign-out-alert-dialog";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";

export type DashboardUser = {
  name: string;
  email: string;
  image?: string | null;
  role?: string | null;
};

const accountNavItems = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Your profile", href: "/profile", icon: UserRound },
] as const;

const exploreNavItems = [
  { label: "Home", href: "/", icon: Home },
] as const;

function isCurrentPath(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardSidebar({ user }: { user: DashboardUser }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const [isSignOutOpen, setIsSignOutOpen] = useState(false);

  function closeMobile() {
    if (isMobile) {
      setOpenMobile(false);
    }
  }

  return (
    <>
      <Sidebar>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                render={<Link href="/" />}
                className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-primary/90 to-brand-strong text-primary-foreground">
                  <TrainFront className="size-5" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col justify-center">
                  <span className="truncate font-heading text-sm font-extrabold tracking-tight text-sidebar-foreground">
                    Railway Express
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">
                    Train Tickets
                  </span>
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarSeparator />

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Account</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {accountNavItems.map((item) => {
                  const active = isCurrentPath(pathname, item.href);

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        render={<Link href={item.href} />}
                        onClick={closeMobile}
                        aria-current={active ? "page" : undefined}
                      >
                        <item.icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Explore</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {exploreNavItems.map((item) => {
                  const active = isCurrentPath(pathname, item.href);

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        render={<Link href={item.href} />}
                        onClick={closeMobile}
                        aria-current={active ? "page" : undefined}
                      >
                        <item.icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-3">
            <div className="flex items-center gap-2.5">
              <UserAvatar
                name={user.name}
                image={user.image}
                className="size-9 text-xs"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-sidebar-foreground">
                  {user.name}
                </p>
                <p className="truncate text-xs text-sidebar-foreground/70">
                  {user.email}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsSignOutOpen(true)}
              className="mt-3 h-9 w-full justify-start gap-2 rounded-lg px-2.5 text-sm font-semibold"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      <SignOutAlertDialog
        open={isSignOutOpen}
        onOpenChange={setIsSignOutOpen}
      />
    </>
  );
}
