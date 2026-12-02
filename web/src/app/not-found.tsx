import Link from "next/link";
import { ArrowRight, Home, MapPin, TrainFront } from "lucide-react";

import { SiteNavbar } from "@/components/layout/site-navbar";

export default function NotFound() {
  return (
    <div className="min-h-screen overflow-hidden bg-background">
      <SiteNavbar />

      <main className="relative flex min-h-[calc(100svh-4rem)] items-center overflow-hidden px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {/* Background decoration */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-32 size-80 rounded-full bg-secondary/70 blur-3xl"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-32 size-80 rounded-full bg-secondary/60 blur-3xl"
        />

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left content */}
          <section className="mx-auto w-full max-w-xl text-center lg:mx-0 lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground">
              <MapPin className="size-4" aria-hidden="true" />
              404 · Route not found
            </div>

            <h1 className="mt-6 text-4xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Looks like you&apos;ve
              <span className="block text-primary">missed your stop.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-md text-base leading-7 text-muted-foreground sm:text-lg lg:mx-0">
              The page you&apos;re looking for doesn&apos;t exist or may have
              been moved. Let&apos;s get you back on track.
            </p>

            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link
                href="/"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:w-auto"
              >
                <Home className="size-4" aria-hidden="true" />
                Back to Homepage
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <p className="mt-5 text-sm text-muted-foreground">
              Please check the web address or return to our homepage.
            </p>
          </section>

          {/* Right visual */}
          <div className="mx-auto w-full max-w-md lg:max-w-none">
            <div className="relative rounded-3xl border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-8">
              {/* Card header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <TrainFront className="size-5" aria-hidden="true" />
                  </span>

                  <div>
                    <p className="text-sm font-bold text-foreground">
                      Railway Express
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Journey information
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive">
                  Off route
                </span>
              </div>

              {/* 404 number */}
              <div className="mt-10 text-center">
                <p className="text-8xl leading-none font-extrabold tracking-tighter text-primary sm:text-9xl">
                  404
                </p>
                <p className="mt-3 text-sm font-semibold text-muted-foreground">
                  This destination is unavailable
                </p>
              </div>

              {/* Railway route illustration */}
              <div className="relative mt-9 rounded-2xl bg-secondary/60 p-5 sm:p-6">
                <div
                  aria-hidden="true"
                  className="absolute bottom-12 left-[2.15rem] top-12 border-l-2 border-dashed border-primary/30"
                />

                <div className="relative space-y-8">
                  {/* Start */}
                  <div className="flex items-center gap-4">
                    <span className="z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-card">
                      <span className="size-2.5 rounded-full bg-primary" />
                    </span>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Current location
                      </p>
                      <p className="mt-1 text-sm font-semibold text-foreground">
                        Your browser
                      </p>
                    </div>
                  </div>

                  {/* Missing route */}
                  <div className="flex items-center gap-4">
                    <span className="z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-destructive/30 bg-card text-destructive">
                      <MapPin className="size-4" aria-hidden="true" />
                    </span>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Destination
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-destructive">
                        Page not found
                      </p>
                    </div>
                  </div>

                  {/* Home destination */}
                  <div className="flex items-center gap-4">
                    <span className="z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-card text-primary">
                      <Home className="size-4" aria-hidden="true" />
                    </span>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Suggested destination
                      </p>
                      <p className="mt-1 text-sm font-semibold text-foreground">
                        Railway Express Homepage
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card footer */}
              <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <TrainFront
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <span>Your next journey starts at home.</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
