"use client";

import {
  ChevronRight,
  ClipboardCheck,
  Gauge,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Route,
  Search,
  ShieldCheck,
  Ticket,
  TicketCheck,
  TrainFront,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import {
  getRoleBadgeLabel,
  getRolePortalLabel,
} from "@/components/dashboard/dashboard-role";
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
  useSidebar,
} from "@/components/ui/sidebar";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export type DashboardUser = {
  name: string;
  email: string;
  image?: string | null;
  role?: string | null;
};

type DashboardNavItem = {
  label: string;
  icon: LucideIcon;
  href?: string;
};

type DashboardNavGroup = {
  label: string;
  items: DashboardNavItem[];
};

const travellerNavGroups: DashboardNavGroup[] = [
  {
    label: "Main menu",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      {
        label: "Profile Settings",
        href: "/dashboard/profile",
        icon: UserRound,
      },
    ],
  },
  {
    label: "Explore",
    items: [{ label: "Home", href: "/", icon: Home }],
  },
];

const adminNavGroups: DashboardNavGroup[] = [
  {
    label: "Administration",
    items: [
      { label: "Overview", icon: LayoutDashboard },
      { label: "Train approvals", icon: ClipboardCheck },
      { label: "Stations", icon: MapPin },
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Bookings", icon: Ticket },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Dashboard", icon: Gauge },
      { label: "My trains", icon: TrainFront },
      { label: "My trips", icon: Route },
    ],
  },
  {
    label: "Your travel",
    items: [
      { label: "My bookings", icon: TicketCheck },
      { label: "Profile", icon: UserRound },
    ],
  },
  {
    label: "Additional",
    items: [{ label: "Search trains", icon: Search }],
  },
];

function isCurrentPath(pathname: string, href: string) {
  if (href === "/" || href === "/dashboard") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardSidebar({ user }: { user: DashboardUser }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const [isSignOutOpen, setIsSignOutOpen] = useState(false);

  const isAdmin = user.role === "ADMIN";
  const portalLabel = getRolePortalLabel(user.role);
  const roleBadgeLabel = getRoleBadgeLabel(user.role);
  const navGroups = isAdmin ? adminNavGroups : travellerNavGroups;

  function closeMobile() {
    if (isMobile) {
      setOpenMobile(false);
    }
  }

  function showComingSoon(label: string) {
    closeMobile();
    toast.add({
      title: "Coming soon",
      description: `${label} will be available in a future update.`,
      type: "info",
    });
  }

  return (
    <>
      <Sidebar>
        <SidebarHeader className="px-3 pt-4 pb-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                render={<Link href={isAdmin ? "/dashboard" : "/"} />}
                onClick={closeMobile}
                className="h-auto rounded-2xl px-2 py-2 hover:bg-sidebar-accent/60 data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary via-primary/90 to-brand-strong text-primary-foreground shadow-sm">
                  <TrainFront className="size-5" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col justify-center">
                  <span className="truncate font-heading text-sm font-extrabold tracking-tight text-sidebar-foreground">
                    Railway Express
                  </span>
                  <span className="truncate text-[10px] font-semibold tracking-wider text-sidebar-foreground/65 uppercase">
                    {portalLabel}
                  </span>
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className="px-2 pt-2">
          {navGroups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel className="px-3 text-[11px] font-semibold tracking-wider text-sidebar-foreground/60 uppercase">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1.5">
                  {group.items.map((item) => {
                    const active = item.href
                      ? isCurrentPath(pathname, item.href)
                      : false;

                    if (item.href) {
                      return (
                        <SidebarMenuItem key={item.label}>
                          <SidebarMenuButton
                            isActive={active}
                            tooltip={item.label}
                            render={<Link href={item.href} />}
                            onClick={closeMobile}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "h-10 gap-3 rounded-full px-3.5 text-sm transition-colors",
                              active
                                ? "border border-sidebar-border/70 bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-xs"
                                : "font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent/55 hover:text-sidebar-foreground",
                            )}
                          >
                            <item.icon aria-hidden="true" />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    }

                    return (
                      <SidebarMenuItem key={item.label}>
                        <SidebarMenuButton
                          tooltip={item.label}
                          onClick={() => showComingSoon(item.label)}
                          className="h-10 gap-3 rounded-full px-3.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent/55 hover:text-sidebar-foreground"
                        >
                          <item.icon aria-hidden="true" />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter className="p-3">
          <div className="rounded-2xl border border-sidebar-border bg-card p-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <UserAvatar
                name={user.name}
                image={user.image}
                className="size-10 text-xs"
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

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-sidebar-border/70 pt-2.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-sidebar-border bg-sidebar-accent/60 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-sidebar-accent-foreground uppercase">
                <ShieldCheck className="size-3" aria-hidden="true" />
                {roleBadgeLabel}
              </span>

              {isAdmin ? null : (
                <Link
                  href="/dashboard/profile"
                  onClick={closeMobile}
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-sidebar-foreground/75 transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  Profile
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsSignOutOpen(true)}
              className="mt-2.5 h-9 w-full justify-start gap-2 rounded-xl px-2.5 text-xs font-semibold"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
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
