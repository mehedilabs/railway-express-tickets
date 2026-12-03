import { Clock3, ShieldCheck, Ticket } from "lucide-react";
import type { ReactNode } from "react";

import { SiteNavbar } from "@/components/layout/site-navbar";

type AuthShellProps = {
  children: ReactNode;
};

const benefits = [
  {
    icon: Ticket,
    title: "Book in minutes",
    description:
      "Search routes, pick your seats, and keep every ticket in one place.",
  },
  {
    icon: ShieldCheck,
    title: "Your details stay secure",
    description:
      "Your account is protected, and your passenger information is only used for your bookings.",
  },
  {
    icon: Clock3,
    title: "Manage every trip",
    description:
      "Return to your booking history and travel details whenever you need them.",
  },
] as const;

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <SiteNavbar />

      <main className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 -left-40 size-[28rem] rounded-full bg-secondary/70 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -bottom-40 size-[28rem] rounded-full bg-secondary/50 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:px-8 lg:py-16">
          <section className="hidden lg:block">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Secure passenger account
            </span>

            <p className="mt-6 max-w-lg text-4xl leading-tight font-bold tracking-tight text-foreground">
              One account for every journey.
            </p>

            <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
              Keep your tickets, passenger details, and booking history
              together — wherever you travel across Bangladesh.
            </p>

            <ul className="mt-9 space-y-5">
              {benefits.map((benefit) => (
                <li key={benefit.title} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                    <benefit.icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {benefit.title}
                    </p>
                    <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
                      {benefit.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-10 rounded-2xl border border-border bg-card/70 p-5">
              <div className="flex items-center gap-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <span className="h-px flex-1 bg-border" />
                Your journey, simplified
                <span className="h-px flex-1 bg-border" />
              </div>
              <div className="mt-5 flex items-center justify-between gap-2">
                {["Search", "Book", "Travel"].map((step, index) => (
                  <div
                    key={step}
                    className="flex flex-1 items-center gap-2 last:flex-none"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-full border border-primary/25 bg-secondary text-xs font-bold text-primary">
                        {index + 1}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {step}
                      </span>
                    </div>
                    {index < 2 ? (
                      <span className="h-px flex-1 border-t border-dashed border-primary/30" />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="mx-auto w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
