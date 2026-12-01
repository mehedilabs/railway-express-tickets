"use client";

import { Menu, TrainFront, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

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

export function SiteNavbar() {
  const pathname = usePathname();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const isMenuOpen = openPath === pathname;

  function closeMenu({ restoreFocus = false } = {}) {
    setOpenPath(null);
    if (restoreFocus) {
      menuButtonRef.current?.focus();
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

          {/* Desktop Sign In */}
          <div className="hidden md:block">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-md hover:shadow-primary/25 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none active:scale-95"
            >
              Sign In
            </Link>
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
                    className="mt-2 pt-4 border-t border-border/50"
                  >
                    <Link
                      href="/login"
                      onClick={() => closeMenu()}
                      className="flex min-h-[3rem] items-center justify-center rounded-xl bg-primary px-5 text-base font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-brand-strong active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                    >
                      Sign In
                    </Link>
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
