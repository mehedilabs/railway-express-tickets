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
      { label: "Train approvals", href: "/admin/trains", icon: ClipboardCheck },
      { label: "Stations", icon: MapPin },
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Bookings", icon: Ticket },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Dashboard", icon: Gauge },
      { label: "My trains", href: "/trains", icon: TrainFront },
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
    items: [{ label: "Search trains", href: "/search", icon: Search }],
  },
];

const operatorNavGroups: DashboardNavGroup[] = [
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
    label: "Operations",
    items: [{ label: "My trains", href: "/trains", icon: TrainFront }],
  },
  {
    label: "Explore",
    items: [
      { label: "Search trains", href: "/search", icon: Search },
      { label: "Home", href: "/", icon: Home },
    ],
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
  const isOperator = user.role === "OPERATOR";
  const portalLabel = getRolePortalLabel(user.role);
  const roleBadgeLabel = getRoleBadgeLabel(user.role);
  const navGroups = isAdmin
    ? adminNavGroups
    : isOperator
      ? operatorNavGroups
      : travellerNavGroups;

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
      <Sidebar className="border-r border-sidebar-border/60">
        {/* ───────── Header ───────── */}
        <SidebarHeader className="relative overflow-hidden px-3 pt-5 pb-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -left-10 size-40 rounded-full bg-primary/15 blur-3xl"
          />
          <SidebarMenu className="relative">
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                render={<Link href={isAdmin ? "/dashboard" : "/"} />}
                onClick={closeMobile}
                className="group/brand h-auto rounded-2xl border border-transparent px-2 py-2 transition-all hover:border-sidebar-border/70 hover:bg-sidebar-accent/50 data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
              >
                <span className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-primary/90 to-brand-strong text-primary-foreground shadow-lg ring-1 shadow-primary/30 ring-white/20 transition-transform duration-300 group-hover/brand:scale-105 group-hover/brand:-rotate-3">
                  <TrainFront className="size-5" aria-hidden="true" />
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 top-0.5 h-1/2 rounded-t-xl bg-gradient-to-b from-white/25 to-transparent"
                  />
                </span>
                <span className="flex min-w-0 flex-col justify-center gap-0.5">
                  <span className="truncate font-heading text-[15px] leading-none font-extrabold tracking-tight text-sidebar-foreground">
                    Railway Express
                  </span>
                  <span className="inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold tracking-widest text-primary uppercase">
                    <span className="size-1 rounded-full bg-primary" />
                    <span className="truncate">{portalLabel}</span>
                  </span>
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        {/* ───────── Navigation ───────── */}
        <SidebarContent className="px-2 pt-1">
          {navGroups.map((group) => (
            <SidebarGroup key={group.label} className="py-2">
              <SidebarGroupLabel className="mb-1 flex items-center gap-2 px-3 text-[10px] font-bold tracking-[0.14em] text-sidebar-foreground/50 uppercase">
                {group.label}
                <span
                  aria-hidden="true"
                  className="h-px flex-1 bg-gradient-to-r from-sidebar-border to-transparent"
                />
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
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
                              "group/item relative h-11 gap-3 overflow-hidden rounded-xl px-2.5 text-sm transition-all duration-200",
                              active
                                ? "bg-gradient-to-r from-primary/15 via-primary/8 to-transparent font-semibold text-sidebar-accent-foreground shadow-xs ring-1 ring-primary/20"
                                : "font-medium text-sidebar-foreground/70 hover:translate-x-0.5 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                            )}
                          >
                            {active ? (
                              <span
                                aria-hidden="true"
                                className="absolute top-1/2 left-0 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_10px] shadow-primary/60"
                              />
                            ) : null}
                            <span
                              className={cn(
                                "flex size-8 shrink-0 items-center justify-center rounded-lg transition-all duration-200",
                                active
                                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                                  : "bg-sidebar-accent/50 text-sidebar-foreground/70 group-hover/item:bg-primary/10 group-hover/item:text-primary",
                              )}
                            >
                              <item.icon
                                className="size-4"
                                aria-hidden="true"
                              />
                            </span>
                            <span className="truncate">{item.label}</span>
                            {active ? (
                              <ChevronRight
                                className="ml-auto size-4 text-primary"
                                aria-hidden="true"
                              />
                            ) : null}
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    }

                    return (
                      <SidebarMenuItem key={item.label}>
                        <SidebarMenuButton
                          tooltip={item.label}
                          onClick={() => showComingSoon(item.label)}
                          className="group/item h-11 gap-3 rounded-xl px-2.5 text-sm font-medium text-sidebar-foreground/70 transition-all duration-200 hover:translate-x-0.5 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                        >
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent/50 text-sidebar-foreground/70 transition-all duration-200 group-hover/item:bg-primary/10 group-hover/item:text-primary">
                            <item.icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="truncate">{item.label}</span>
                          <span className="ml-auto rounded-full border border-sidebar-border/70 bg-sidebar-accent/40 px-1.5 py-px text-[9px] font-semibold tracking-wide text-sidebar-foreground/50 uppercase group-data-[collapsible=icon]:hidden">
                            Soon
                          </span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        {/* ───────── Footer ───────── */}
        <SidebarFooter className="p-3">
          <div className="rounded-2xl bg-gradient-to-br from-primary/40 via-sidebar-border to-brand-strong/30 p-px shadow-sm">
            <div className="rounded-[15px] bg-card p-3">
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  <UserAvatar
                    name={user.name}
                    image={user.image}
                    className="size-11 text-xs ring-2 ring-primary/20 ring-offset-2 ring-offset-card"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-card bg-emerald-500"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm leading-tight font-bold text-sidebar-foreground">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-sidebar-foreground/60">
                    {user.email}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-sidebar-accent/40 px-2.5 py-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-sidebar-accent-foreground uppercase">
                  <ShieldCheck
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  {roleBadgeLabel}
                </span>

                {isAdmin ? null : (
                  <Link
                    href="/dashboard/profile"
                    onClick={closeMobile}
                    className="group/profile inline-flex items-center gap-0.5 text-xs font-semibold text-sidebar-foreground/70 transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none"
                  >
                    Profile
                    <ChevronRight
                      className="size-3.5 transition-transform group-hover/profile:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsSignOutOpen(true)}
                className="mt-2.5 h-9 w-full justify-start gap-2 rounded-xl px-2.5 text-xs font-semibold transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                Sign out
              </Button>
            </div>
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
