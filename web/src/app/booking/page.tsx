import { CalendarX2, CircleAlert, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { BookingForm } from "@/components/booking/booking-form";
import { SiteNavbar } from "@/components/layout/site-navbar";
import { buttonVariants } from "@/components/ui/button";
import { withRedirect } from "@/lib/redirect";
import { getSession } from "@/lib/session";
import { fetchPublicTrain } from "@/lib/trains-server";
import { type Train } from "@/lib/train-types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Book your trip | Railway Express",
  description:
    "Enter passenger details and reserve your seats on Railway Express.",
};

const MAX_PASSENGERS = 6;

function firstValue(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;

  return typeof raw === "string" ? raw.trim() : "";
}

function parsePassengers(value: string | string[] | undefined): number {
  const passengers = Number.parseInt(firstValue(value), 10);

  return Number.isFinite(passengers)
    ? Math.min(MAX_PASSENGERS, Math.max(1, passengers))
    : 1;
}

function buildReturnPath(
  trainId: string,
  date: string,
  passengers: number,
): string {
  const params = new URLSearchParams({ trainId, passengers: String(passengers) });

  if (date) {
    params.set("date", date);
  }

  return `/booking?${params.toString()}`;
}

function BookingSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="h-[32rem] rounded-3xl bg-muted" aria-hidden="true" />
      <div className="h-72 rounded-3xl bg-muted" aria-hidden="true" />
    </div>
  );
}

function Notice({
  title,
  message,
  actionHref,
  actionLabel,
  tone = "warning",
}: {
  title: string;
  message: string;
  actionHref: string;
  actionLabel: string;
  tone?: "warning" | "error";
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center gap-3 rounded-3xl border p-10 text-center",
        tone === "error"
          ? "border-destructive/30 bg-destructive/5"
          : "border-amber-500/30 bg-amber-500/10",
      )}
    >
      <span
        className={cn(
          "flex size-14 items-center justify-center rounded-full ring-8",
          tone === "error"
            ? "bg-destructive/10 text-destructive ring-destructive/5"
            : "bg-amber-500/10 text-amber-600 ring-amber-500/5 dark:text-amber-400",
        )}
      >
        {tone === "error" ? (
          <CircleAlert className="size-6" aria-hidden="true" />
        ) : (
          <CalendarX2 className="size-6" aria-hidden="true" />
        )}
      </span>
      <div>
        <p className="font-heading text-base font-bold text-foreground">
          {title}
        </p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
      </div>
      <Link
        href={actionHref}
        className={cn(
          buttonVariants({ variant: "outline", size: "lg" }),
          "gap-2 rounded-xl font-semibold",
        )}
      >
        <Search className="size-4" aria-hidden="true" />
        {actionLabel}
      </Link>
    </div>
  );
}

async function BookingContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  const trainId = firstValue(params.trainId);
  const date = firstValue(params.date);
  const passengers = parsePassengers(params.passengers);

  const returnPath = buildReturnPath(trainId, date, passengers);

  const session = await getSession();

  // Guests sign in (or sign up) first and come straight back here.
  if (!session) {
    redirect(withRedirect("/login", returnPath));
  }

  if (!trainId) {
    return (
      <Notice
        title="Choose a train first"
        message="Search for a route and pick a train to start your booking."
        actionHref="/search"
        actionLabel="Search trains"
      />
    );
  }

  let train: Train | null = null;
  let loadError: string | null = null;

  try {
    train = await fetchPublicTrain(trainId);
  } catch (error) {
    loadError =
      error instanceof Error
        ? error.message
        : "We couldn't load that train right now. Please try again.";
  }

  if (loadError) {
    return (
      <Notice
        title="Train could not be loaded"
        message={loadError}
        actionHref="/search"
        actionLabel="Back to search"
        tone="error"
      />
    );
  }

  if (!train) {
    return (
      <Notice
        title="Train not available"
        message="That train does not exist or is no longer open for booking."
        actionHref="/search"
        actionLabel="Search other trains"
      />
    );
  }

  return (
    <BookingForm
      train={train}
      initialDate={date}
      passengerCount={passengers}
      user={{ name: session.user.name, email: session.user.email }}
    />
  );
}

export default function BookingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <>
      <SiteNavbar />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <Suspense fallback={<BookingSkeleton />}>
            <BookingContent searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </>
  );
}
