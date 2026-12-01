"use client";

import { Menu, TrainFront, X } from "lucide-react";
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
  // Keying the open state by path closes the menu automatically on navigation,
  // including browser back and forward, without an effect.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const isMenuOpen = openPath === pathname;

  function closeMenu({ restoreFocus = false } = {}) {
    setOpenPath(null);

    if (restoreFocus) {
      menuButtonRef.current?.focus();
    }
  }

  return (
    <header
      className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isMenuOpen) {
          closeMenu({ restoreFocus: true });
        }
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-3 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <TrainFront className="size-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col justify-center">
            <span className="text-base leading-tight font-semibold tracking-tight text-foreground">
              Railway Express
            </span>
            <span className="mt-0.5 text-xs leading-none font-medium text-muted-foreground">
              Train tickets
            </span>
          </span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {navigation.map((item) => {
            const active = isCurrentPath(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none",
                  active
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:block">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand-strong focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
          >
            Sign In
          </Link>
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none md:hidden"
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
          {isMenuOpen ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {isMenuOpen ? (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="border-t border-border bg-card md:hidden"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:px-6">
            {navigation.map((item) => {
              const active = isCurrentPath(pathname, item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => closeMenu()}
                  className={cn(
                    "flex min-h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none",
                    active
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/login"
              onClick={() => closeMenu()}
              className="mt-2 flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand-strong focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
            >
              Sign In
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
