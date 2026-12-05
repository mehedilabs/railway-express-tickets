import {
  CalendarDays,
  CircleAlert,
  Clock,
  Construction,
  Mail,
  MapPin,
  Phone,
  Search,
  Ticket,
  TrainFront,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SiteNavbar } from "@/components/layout/site-navbar";
import { buttonVariants } from "@/components/ui/button";
import { withRedirect } from "@/lib/redirect";
import { getSession } from "@/lib/session";
import { fetchBooking } from "@/lib/trains-server";
import { formatTaka, formatTravelDate, type Booking } from "@/lib/train-types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Payment | Railway Express",
  description: "Complete payment for your Railway Express booking.",
};

// The pathname and booking data vary per request, so this route blocks
// instead of prerendering a static shell (SiteNavbar reads the pathname).
export const instant = false;

function PaymentSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-40 rounded-3xl bg-muted" />
      <div className="h-72 rounded-3xl bg-muted" />
    </div>
  );
}

function BookingSummary({ booking }: { booking: Booking }) {
  return (
    <section
      aria-labelledby="booking-summary-heading"
      className="rounded-3xl border border-border/70 bg-card p-5 shadow-sm sm:p-6"
    >
      <h2
        id="booking-summary-heading"
        className="flex items-center gap-2 font-heading text-lg font-bold text-foreground"
      >
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Ticket className="size-4" aria-hidden="true" />
        </span>
        Booking summary
      </h2>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border/60 bg-muted/40 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <TrainFront className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-base font-bold text-foreground">
              {booking.train.name}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {booking.train.origin} → {booking.train.destination}
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="font-heading text-xl leading-none font-extrabold tracking-tight text-primary">
            {formatTaka(booking.totalAmountMinor)}
          </p>
          <p className="mt-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            total
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border/60 p-3.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            <CalendarDays className="size-3.5 text-primary" aria-hidden="true" />
            Travel date
          </dt>
          <dd className="mt-1.5 text-sm font-semibold text-foreground">
            {formatTravelDate(booking.travelDate)}
          </dd>
        </div>

        <div className="rounded-2xl border border-border/60 p-3.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            <Clock className="size-3.5 text-primary" aria-hidden="true" />
            Departure
          </dt>
          <dd className="mt-1.5 text-sm font-semibold text-foreground">
            {booking.train.departureTime} → {booking.train.arrivalTime} (
            {booking.train.timezone})
          </dd>
        </div>

        <div className="rounded-2xl border border-border/60 p-3.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            <UserRound className="size-3.5 text-primary" aria-hidden="true" />
            Contact
          </dt>
          <dd className="mt-1.5 text-sm font-semibold break-words text-foreground">
            {booking.contact.fullName}
          </dd>
        </div>

        <div className="rounded-2xl border border-border/60 p-3.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            <Mail className="size-3.5 text-primary" aria-hidden="true" />
            Reach you at
          </dt>
          <dd className="mt-1.5 text-sm font-semibold break-words text-foreground">
            {booking.contact.email}
            <span className="flex items-center gap-1.5 font-normal text-muted-foreground">
              <Phone className="size-3.5" aria-hidden="true" />
              {booking.contact.phone}
            </span>
          </dd>
        </div>
      </dl>

      <div className="mt-5 border-t border-border/60 pt-4">
        <h3 className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
          Passengers ({booking.passengers.length})
        </h3>
        <ol className="mt-2 space-y-1.5">
          {booking.passengers.map((passenger, index) => (
            <li
              key={`${passenger.name}-${index}`}
              className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2 text-sm"
            >
              <span className="truncate font-medium text-foreground">
                {passenger.name}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                Ticket {index + 1}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Booking reference:{" "}
        <span className="font-mono font-semibold text-foreground">
          {booking.id}
        </span>
      </p>
    </section>
  );
}

async function PaymentContent({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId: id } = await params;

  const session = await getSession();
  const returnPath = `/payment/${id}`;

  if (!session) {
    redirect(withRedirect("/login", returnPath));
  }

  let booking: Booking | null = null;
  let loadError: string | null = null;

  try {
    booking = await fetchBooking(id);
  } catch (error) {
    loadError =
      error instanceof Error
        ? error.message
        : "We couldn't load your booking right now. Please try again.";
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-3xl border border-destructive/30 bg-destructive/5 p-10 text-center"
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive ring-8 ring-destructive/5">
          <CircleAlert className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">
            Booking could not be loaded
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
        </div>
        <Link
          href="/dashboard"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "rounded-xl font-semibold",
          )}
        >
          Go to dashboard
        </Link>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-primary/25 bg-primary/[0.03] p-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
          <Ticket className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="font-heading text-base font-bold text-foreground">
            Booking not found
          </p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            This booking does not exist, belongs to another account, or has
            been removed.
          </p>
        </div>
        <Link
          href="/search"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "gap-2 rounded-xl font-semibold",
          )}
        >
          <Search className="size-4" aria-hidden="true" />
          Search trains
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ───────── Payment placeholder ───────── */}
      <section
        aria-labelledby="payment-status-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/12 via-card to-brand-strong/10 p-6 text-center shadow-sm sm:p-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-primary/15 blur-3xl"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-xs backdrop-blur">
            <Construction className="size-3.5" aria-hidden="true" />
            Coming soon
          </span>

          <h1
            id="payment-status-heading"
            className="mt-4 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            Payment is{" "}
            <span className="bg-gradient-to-r from-primary to-brand-strong bg-clip-text text-transparent">
              coming soon
            </span>
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
            Your booking has been saved successfully. Online payment is not
            implemented yet — once it is, you will be able to pay here and
            receive your tickets.
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/search"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "gap-2 rounded-xl font-semibold",
              )}
            >
              <Search className="size-4" aria-hidden="true" />
              Search more trains
            </Link>
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "rounded-xl font-semibold",
              )}
            >
              Go to dashboard
            </Link>
          </div>
        </div>
      </section>

      <BookingSummary booking={booking} />
    </div>
  );
}

export default function PaymentPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  return (
    <>
      <SiteNavbar />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
          <Suspense fallback={<PaymentSkeleton />}>
            <PaymentContent params={params} />
          </Suspense>
        </div>
      </main>
    </>
  );
}
