"use client";

import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  TrainFront,
  UserRound,
  X,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { UserAvatar } from "@/components/profile/user-avatar";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Home", href: "/" },
  { label: "Find Trains", href: "/search" },
  { label: "My Bookings", href: "/bookings" },
  { label: "Help", href: "/help" },
] as const;

function isCurrentPath(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getDisplayName(name: string) {
  return name.trim().split(/\s+/)[0] || "Account";
}

export function SiteNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { data: session, isPending } = authClient.useSession();
  const isMenuOpen = openPath === pathname;

  function closeMenu({ restoreFocus = false } = {}) {
    setOpenPath(null);
    if (restoreFocus) {
      menuButtonRef.current?.focus();
    }
  }

  useEffect(() => {
    if (!isUserMenuOpen) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !userMenuRef.current?.contains(event.target)
      ) {
        setIsUserMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
        userMenuButtonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isUserMenuOpen]);

  async function handleSignOut() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    setIsUserMenuOpen(false);
    setOpenPath(null);

    try {
      await authClient.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <header
        className="sticky top-0 z-50 border-b border-border/60 bg-card/80 backdrop-blur-xl supports-[backdrop-filter]:bg-card/70 transition-colors duration-300"
        onKeyDown={(event) => {
          if (event.key === "Escape" && isMenuOpen) {
            closeMenu({ restoreFocus: true });
          }
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* --- NEW PREMIUM LOGO --- */}
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-3 rounded-2xl p-1 pr-3 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
          >
            <div className="relative flex size-10 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-primary via-primary/90 to-brand-strong shadow-md transition-all duration-300 group-hover:scale-105 group-hover:shadow-primary/30">
              {/* Glossy shine effect */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-50" />
              <div className="absolute -top-4 -right-4 size-10 rotate-45 bg-white/20 blur-sm transition-transform duration-700 group-hover:-translate-y-8 group-hover:translate-x-8" />
              <TrainFront
                className="relative z-10 size-5 text-primary-foreground transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </div>
            <div className="flex flex-col justify-center">
              <span className="font-heading text-[17px] leading-tight font-extrabold tracking-tight text-foreground transition-colors group-hover:text-primary">
                Railway Express
              </span>
              <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Train Tickets
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1.5 md:flex bg-muted/40 p-1.5 rounded-2xl border border-border/50"
          >
            {navigation.map((item) => {
              const active = isCurrentPath(pathname, item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex min-h-[2.5rem] items-center rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none",
                    active
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="nav-active-pill"
                      className="absolute inset-0 rounded-xl bg-card shadow-sm border border-border/50"
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 30,
                      }}
                    />
                  ) : null}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Desktop Account */}
          <div className="hidden md:block">
            {isPending ? (
              <div
                aria-hidden="true"
                className="h-11 w-32 animate-pulse rounded-xl bg-muted"
              />
            ) : session ? (
              <div ref={userMenuRef} className="relative">
                <button
                  ref={userMenuButtonRef}
                  type="button"
                  id="user-menu-button"
                  aria-haspopup="menu"
                  aria-expanded={isUserMenuOpen}
                  aria-controls="user-menu"
                  onClick={() => setIsUserMenuOpen((open) => !open)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-2.5 pr-3 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <UserAvatar
                    name={session.user.name}
                    image={session.user.image}
                    className="size-8 text-xs"
                  />
                  <span className="max-w-28 truncate">
                    {getDisplayName(session.user.name)}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "size-4 text-muted-foreground transition-transform duration-200",
                      isUserMenuOpen && "rotate-180",
                    )}
                  />
                </button>

                <AnimatePresence>
                  {isUserMenuOpen ? (
                    <motion.div
                      key="user-menu"
                      id="user-menu"
                      role="menu"
                      aria-label="Account menu"
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-xl shadow-primary/5"
                    >
                      <div className="px-3 py-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {session.user.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {session.user.email}
                        </p>
                      </div>

                      <div className="my-1 h-px bg-border" aria-hidden="true" />

                      <Link
                        href="/dashboard"
                        role="menuitem"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                      >
                        <LayoutDashboard
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        Dashboard
                      </Link>

                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                      >
                        <UserRound
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        Your profile
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        disabled={isSigningOut}
                        className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 focus-visible:text-destructive focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60"
                      >
                        <LogOut
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        {isSigningOut ? "Signing out…" : "Sign out"}
                      </button>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-md hover:shadow-primary/25 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none active:scale-95"
              >
                Sign In
              </Link>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-sm transition-all duration-200 hover:bg-muted hover:border-border/80 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none active:scale-95 md:hidden"
            aria-expanded={isMenuOpen}
            aria-controls="mobile-navigation"
            aria-label={isMenuOpen ? "Close main menu" : "Open main menu"}
            onClick={() => {
              if (isMenuOpen) {
                closeMenu();
              } else {
                setOpenPath(pathname);
              }
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              {isMenuOpen ? (
                <motion.div
                  key="close"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <X className="size-5" aria-hidden="true" />
                </motion.div>
              ) : (
                <motion.div
                  key="menu"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <Menu className="size-5" aria-hidden="true" />
                </motion.div>
              )}
            </AnimatePresence>
          </button>
        </div>

        {/* Mobile Navigation Overlay */}
        <AnimatePresence initial={false}>
          {isMenuOpen ? (
            <>
              {/* Backdrop for mobile */}
              <motion.div
                key="backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => closeMenu()}
                className="fixed inset-0 top-16 z-40 bg-background/80 backdrop-blur-sm md:hidden"
              />

              <motion.nav
                key="mobile-navigation"
                id="mobile-navigation"
                aria-label="Mobile navigation"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} // smoother spring-like ease
                className="relative z-50 overflow-hidden border-t border-border bg-card md:hidden shadow-xl"
              >
                <div className="mx-auto flex max-w-6xl flex-col gap-1.5 px-4 py-4 sm:px-6">
                  {navigation.map((item, index) => {
                    const active = isCurrentPath(pathname, item.href);

                    return (
                      <motion.div
                        key={item.href}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ delay: 0.03 * index, duration: 0.2 }}
                      >
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => closeMenu()}
                          className={cn(
                            "flex min-h-[3rem] items-center rounded-xl px-4 text-base font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none",
                            active
                              ? "bg-primary/10 text-primary"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          {item.label}
                          {active && (
                            <motion.div
                              layoutId="mobile-active-dot"
                              className="ml-auto size-1.5 rounded-full bg-primary"
                            />
                          )}
                        </Link>
                      </motion.div>
                    );
                  })}

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="mt-2 space-y-1.5 border-t border-border/50 pt-4"
                  >
                    {isPending ? (
                      <div
                        aria-hidden="true"
                        className="h-16 animate-pulse rounded-xl bg-muted"
                      />
                    ) : session ? (
                      <>
                        <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
                          <UserAvatar
                            name={session.user.name}
                            image={session.user.image}
                            className="size-10 text-sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {session.user.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {session.user.email}
                            </p>
                          </div>
                        </div>

                        <Link
                          href="/dashboard"
                          onClick={() => closeMenu()}
                          className="flex min-h-[3rem] items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                        >
                          <LayoutDashboard
                            className="size-4"
                            aria-hidden="true"
                          />
                          Dashboard
                        </Link>

                        <Link
                          href="/profile"
                          onClick={() => closeMenu()}
                          className="flex min-h-[3rem] items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                        >
                          <UserRound
                            className="size-4"
                            aria-hidden="true"
                          />
                          Your profile
                        </Link>

                        <button
                          type="button"
                          onClick={handleSignOut}
                          disabled={isSigningOut}
                          className="flex min-h-[3rem] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60"
                        >
                          <LogOut className="size-4" aria-hidden="true" />
                          {isSigningOut ? "Signing out…" : "Sign out"}
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href="/login"
                          onClick={() => closeMenu()}
                          className="flex min-h-[3rem] items-center justify-center rounded-xl bg-primary px-5 text-base font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-brand-strong active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                        >
                          Sign In
                        </Link>
                        <Link
                          href="/signup"
                          onClick={() => closeMenu()}
                          className="flex min-h-[3rem] items-center justify-center rounded-xl border border-border bg-card px-5 text-base font-semibold text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                        >
                          Create account
                        </Link>
                      </>
                    )}
                  </motion.div>
                </div>
              </motion.nav>
            </>
          ) : null}
        </AnimatePresence>
      </header>
    </MotionConfig>
  );
}
