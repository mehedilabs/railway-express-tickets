"use client";

import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  MapPin,
  TrainFront,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { adminApiFetch } from "@/lib/admin-api-client";
import { formatTaka, type Train } from "@/lib/train-types";

type TrainApprovalsClientProps = {
  initialTrains: Train[];
};

function readDetail(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const detail = (payload as { detail?: unknown }).detail;

    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
  }

  return fallback;
}

export function TrainApprovalsClient({ initialTrains }: TrainApprovalsClientProps) {
  const [trains, setTrains] = useState<Train[]>(initialTrains);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  async function approveTrain(train: Train) {
    if (approvingId) {
      return;
    }

    setApprovingId(train.id);

    try {
      const response = await adminApiFetch(
        `/api/v1/trains/${train.id}/approve`,
        {
          method: "POST",
          headers: { Accept: "application/json" },
        },
      );

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message = readDetail(
          payload,
          "We couldn't approve that train. Please try again.",
        );
        toast.add({
          title: "Train not approved",
          description: message,
          type: "error",
        });

        // Refresh the list: the train may already have been approved.
        if (response.status === 409) {
          setTrains((current) =>
            current.filter((item) => item.id !== train.id),
          );
        }

        return;
      }

      setTrains((current) =>
        current.filter((item) => item.id !== train.id),
      );
      toast.add({
        title: "Train approved",
        description: `${train.name} is now visible to passengers.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Train not approved",
        description:
          "We couldn't approve that train. Please check your connection and try again.",
        type: "error",
      });
    } finally {
      setApprovingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ───────── Hero ───────── */}
      <section
        aria-labelledby="approvals-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/12 via-card to-brand-strong/10 p-6 shadow-sm sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-primary/15 blur-3xl"
        />
        <ClipboardCheck
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 size-44 -rotate-6 text-primary/[0.07] sm:size-56"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-xs backdrop-blur">
            <ClipboardCheck className="size-3.5" aria-hidden="true" />
            Administration
          </span>

          <h1
            id="approvals-heading"
            className="mt-4 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            Train{" "}
            <span className="bg-gradient-to-r from-primary to-brand-strong bg-clip-text text-transparent">
              approvals
            </span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Review trains submitted by operators. Approved trains become
            visible to passengers in public search immediately.
          </p>
        </div>
      </section>

      {/* ───────── Pending list ───────── */}
      <section
        aria-labelledby="pending-trains-heading"
        className="rounded-3xl border border-border/70 bg-card p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="pending-trains-heading"
              className="font-heading text-lg font-bold text-foreground"
            >
              Awaiting approval
            </h2>
            <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
              {trains.length} pending{" "}
              {trains.length === 1 ? "train" : "trains"}
            </p>
          </div>
        </div>

        <div className="mt-5">
          {trains.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.03] p-10 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
                <CheckCircle2 className="size-6" aria-hidden="true" />
              </span>
              <div>
                <p className="font-heading text-base font-bold text-foreground">
                  All caught up
                </p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  There are no trains waiting for approval right now.
                </p>
              </div>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {trains.map((train) => {
                const isApproving = approvingId === train.id;
                const busy = approvingId !== null;

                return (
                  <li
                    key={train.id}
                    className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4 transition-colors hover:border-primary/30 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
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

                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-600 uppercase dark:text-amber-400">
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-amber-500"
                        />
                        Pending
                      </span>
                    </div>

                    <dl className="grid grid-cols-2 gap-2 border-t border-border/60 pt-3 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">Departure</dt>
                        <dd className="mt-0.5 flex items-center gap-1 font-semibold text-foreground">
                          <Clock className="size-3.5 text-primary" aria-hidden="true" />
                          {train.departureTime}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Arrival</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">
                          {train.arrivalTime}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Fare</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">
                          {formatTaka(train.fare.amountMinor)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Seats</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">
                          {train.capacity}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex justify-end border-t border-border/60 pt-3">
                      <Button
                        type="button"
                        disabled={busy}
                        onClick={() => approveTrain(train)}
                        className="gap-2 rounded-xl px-5 font-semibold"
                      >
                        {isApproving ? (
                          <>
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                            Approving…
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            Approve train
                          </>
                        )}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export function TrainApprovalsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
      <div className="h-40 rounded-3xl bg-muted" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="h-56 rounded-2xl bg-muted" />
        <div className="h-56 rounded-2xl bg-muted" />
      </div>
    </div>
  );
}
