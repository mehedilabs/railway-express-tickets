import {
  ArrowRight,
  CalendarDays,
  CircleAlert,
  Clock,
  MapPin,
  Search,
  TrainFront,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { TrainSearchForm } from "@/components/home/train-search-form";
import { SiteNavbar } from "@/components/layout/site-navbar";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { withRedirect } from "@/lib/redirect";
import { getSession } from "@/lib/session";
import { fetchPublicTrains } from "@/lib/trains-server";
import { formatTaka, type Train } from "@/lib/train-types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Search trains | Railway Express",
  description:
    "Find approved trains across Bangladesh and book your seat in minutes.",
};

const MAX_PASSENGERS = 6;

type SearchQuery = {
  from: string;
  to: string;
  date: string;
  passengers: number;
};

function firstValue(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;

  return typeof raw === "string" ? raw.trim() : "";
}

function parseQuery(params: Record<string, string | string[] | undefined>): SearchQuery {
  const passengers = Number.parseInt(firstValue(params.passengers), 10);

  return {
    from: firstValue(params.from),
    to: firstValue(params.to),
    date: firstValue(params.date),
    passengers: Number.isFinite(passengers)
      ? Math.min(MAX_PASSENGERS, Math.max(1, passengers))
      : 1,
  };
}

function matchesStation(station: string, query: string): boolean {
  if (!query) {
    return true;
  }

  return station.toLowerCase().includes(query.toLowerCase());
}

function matchesQuery(train: Train, query: SearchQuery): boolean {
  return (
    matchesStation(train.origin, query.from) &&
    matchesStation(train.destination, query.to)
  );
}

function buildBookingHref(trainId: string, query: SearchQuery): string {
  const params = new URLSearchParams({ trainId });

  if (query.date) {
    params.set("date", query.date);
  }

  params.set("passengers", String(query.passengers));

  return `/booking?${params.toString()}`;
}

function TrainCard({ train, bookHref }: { train: Train; bookHref: string }) {
  return (
    <article className="group flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-md group-hover:shadow-primary/30">
            <TrainFront className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-heading text-base font-bold text-foreground">
              {train.name}
            </h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {train.origin} → {train.destination}
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="font-heading text-xl leading-none font-extrabold tracking-tight text-primary">
            {formatTaka(train.fare.amountMinor)}
          </p>
          <p className="mt-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            per seat
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border/60 pt-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-4 text-primary" aria-hidden="true" />
          <span className="font-semibold text-foreground">
            {train.departureTime}
          </span>
          <span aria-hidden="true">→</span>
          <span className="font-semibold text-foreground">
            {train.arrivalTime}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4 text-primary" aria-hidden="true" />
          {train.timezone}
        </span>
      </div>

      <div className="flex justify-end">
        <Link
          href={bookHref}
          className={cn(
            buttonVariants({ variant: "default", size: "lg" }),
            "gap-2 rounded-xl px-5 font-semibold",
          )}
        >
          Book now
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function ResultsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading trains">
      <Skeleton className="h-14 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );
}

function SearchHeader({ query, count }: { query: SearchQuery; count: number }) {
  const criteria = [
    query.from || query.to
      ? [query.from, query.to].filter(Boolean).join(" → ")
      : "All routes",
    query.date || undefined,
    `passenger${query.passengers > 1 ? "s" : ""}: ${query.passengers}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-heading text-2xl leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">
          Available trains
        </h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span aria-live="polite">
            {count} {count === 1 ? "train" : "trains"} found
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span>{criteria.join(" · ")}</span>
        </p>
      </div>
    </div>
  );
}

function EmptyResults({ hasCriteria }: { hasCriteria: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-primary/25 bg-primary/[0.03] p-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
        <Search className="size-6" aria-hidden="true" />
      </span>
      <div>
        <p className="font-heading text-base font-bold text-foreground">
          {hasCriteria ? "No trains match your search" : "No trains available yet"}
        </p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {hasCriteria
            ? "Try different stations, or clear the search to see every approved train."
            : "Approved trains will appear here as soon as they are published."}
        </p>
      </div>
      {hasCriteria ? (
        <Link
          href="/search"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "rounded-xl font-semibold",
          )}
        >
          Show all trains
        </Link>
      ) : null}
    </div>
  );
}

async function SearchContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseQuery(await searchParams);
  const hasCriteria = Boolean(query.from || query.to);

  let trains: Train[] | null = null;
  let loadError: string | null = null;

  try {
    trains = await fetchPublicTrains();
  } catch (error) {
    loadError =
      error instanceof Error
        ? error.message
        : "We couldn't load trains right now. Please try again.";
  }

  // Signed-in travellers go straight to the booking form; guests sign in
  // first and are returned to the same booking page afterwards.
  const session = await getSession();

  const bookHrefFor = (train: Train) => {
    const bookingHref = buildBookingHref(train.id, query);

    return session ? bookingHref : withRedirect("/login", bookingHref);
  };

  const matching = trains?.filter((train) => matchesQuery(train, query)) ?? [];
  const others =
    trains?.filter((train) => !matchesQuery(train, query)) ?? [];

  return (
    <div className="space-y-6">
      <TrainSearchForm />

      {loadError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-3xl border border-destructive/30 bg-destructive/5 p-10 text-center"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive ring-8 ring-destructive/5">
            <CircleAlert className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Trains could not be loaded
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
          </div>
          <Link
            href="/search"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "rounded-xl font-semibold",
            )}
          >
            Try again
          </Link>
        </div>
      ) : trains && trains.length === 0 ? (
        <EmptyResults hasCriteria={false} />
      ) : (
        <>
          <SearchHeader query={query} count={matching.length + others.length} />

          {matching.length === 0 && others.length > 0 ? (
            <EmptyResults hasCriteria />
          ) : null}

          {matching.length > 0 ? (
            <section aria-labelledby="matching-trains-heading" className="space-y-4">
              {hasCriteria ? (
                <h2
                  id="matching-trains-heading"
                  className="flex items-center gap-2 font-heading text-lg font-bold text-foreground"
                >
                  <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <TrainFront className="size-4" aria-hidden="true" />
                  </span>
                  Matching trains
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                    {matching.length}
                  </span>
                </h2>
              ) : null}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {matching.map((train) => (
                  <TrainCard
                    key={train.id}
                    train={train}
                    bookHref={bookHrefFor(train)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {hasCriteria && others.length > 0 ? (
            <section aria-labelledby="other-trains-heading" className="space-y-4">
              <h2
                id="other-trains-heading"
                className="flex items-center gap-2 font-heading text-lg font-bold text-foreground"
              >
                <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <TrainFront className="size-4" aria-hidden="true" />
                </span>
                Other approved trains
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
                  {others.length}
                </span>
              </h2>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {others.map((train) => (
                  <TrainCard
                    key={train.id}
                    train={train}
                    bookHref={bookHrefFor(train)}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <>
      <SiteNavbar />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <Suspense fallback={<ResultsSkeleton />}>
            <SearchContent searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </>
  );
}
