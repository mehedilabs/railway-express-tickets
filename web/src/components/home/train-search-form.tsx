"use client";

import {
  ArrowLeftRight,
  ArrowUpDown,
  CalendarDays,
  CircleAlert,
  type LucideIcon,
  MapPin,
  Minus,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_PASSENGERS = 6;

const stations = [
  "Dhaka",
  "Biman Bandar",
  "Narayanganj",
  "Chattogram",
  "Cox's Bazar",
  "Cumilla",
  "Feni",
  "Akhaura",
  "Brahmanbaria",
  "Sylhet",
  "Sreemangal",
  "Mymensingh",
  "Jamalpur",
  "Tangail",
  "Sirajganj",
  "Rajshahi",
  "Natore",
  "Ishwardi",
  "Bogura",
  "Santahar",
  "Khulna",
  "Jashore",
  "Rangpur",
  "Lalmonirhat",
  "Dinajpur",
  "Panchagarh",
] as const;

const popularRoutes = [
  { from: "Dhaka", to: "Chattogram" },
  { from: "Dhaka", to: "Sylhet" },
  { from: "Dhaka", to: "Rajshahi" },
  { from: "Dhaka", to: "Khulna" },
  { from: "Dhaka", to: "Rangpur" },
] as const;

// Called only from user event handlers, never during rendering.
function getLocalDateString(): string {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const fieldShellClassName =
  "flex h-[3.5rem] min-w-0 items-center gap-3 rounded-xl border border-input bg-background px-3.5 transition focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40";

const fieldLabelClassName =
  "text-xs leading-4 font-semibold text-muted-foreground";

const fieldInputClassName =
  "h-6 w-full min-w-0 bg-transparent text-base font-semibold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/80";

function Field({
  label,
  icon: Icon,
  className,
  children,
}: {
  label: string;
  icon: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn(fieldShellClassName, "cursor-text", className)}>
      <Icon className="size-[18px] shrink-0 text-primary" aria-hidden="true" />

      <span className="flex min-w-0 flex-1 flex-col">
        <span className={fieldLabelClassName}>{label}</span>
        {children}
      </span>
    </label>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition-colors after:absolute after:-inset-1.5 hover:bg-secondary hover:text-secondary-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function TrainSearchForm() {
  const router = useRouter();

  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [passengers, setPassengers] = useState(1);
  const [error, setError] = useState<string | null>(null);

  // Initially empty to keep server and client rendering consistent.
  const [today, setToday] = useState("");

  function updateToday() {
    setToday(getLocalDateString());
  }

  function swapStations() {
    setOrigin(destination);
    setDestination(origin);
    setError(null);
  }

  function changePassengers(delta: number) {
    setPassengers((current) =>
      Math.min(MAX_PASSENGERS, Math.max(1, current + delta)),
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const from = origin.trim();
    const to = destination.trim();

    if (!from || !to) {
      setError("Please enter both the departure and arrival station.");
      return;
    }

    if (from.toLowerCase() === to.toLowerCase()) {
      setError("From and To stations can't be the same.");
      return;
    }

    if (!travelDate) {
      setError("Please choose your travel date.");
      return;
    }

    if (travelDate < getLocalDateString()) {
      setError("Please choose today or a future date.");
      return;
    }

    setError(null);

    const params = new URLSearchParams({
      from,
      to,
      date: travelDate,
      passengers: String(passengers),
    });

    router.push(`/search?${params.toString()}`);
  }

  return (
    <form
      aria-label="Search trains"
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-card p-3.5 shadow-xl shadow-primary/10 sm:rounded-3xl sm:p-4 lg:p-5"
    >
      <datalist id="bd-stations">
        {stations.map((station) => (
          <option key={station} value={station} />
        ))}
      </datalist>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,0.85fr)_auto] lg:items-center">
        <div className="relative col-span-2 grid gap-2.5 sm:grid-cols-2 lg:col-span-1">
          <Field label="From" icon={MapPin} className="pr-14 sm:pr-6">
            <input
              id="from-station"
              name="from"
              type="text"
              list="bd-stations"
              autoComplete="off"
              spellCheck={false}
              placeholder="Station or city"
              value={origin}
              onChange={(event) => {
                setOrigin(event.target.value);
                setError(null);
              }}
              className={fieldInputClassName}
            />
          </Field>

          <button
            type="button"
            aria-label="Swap origin and destination stations"
            onClick={swapStations}
            className="absolute top-1/2 right-3 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-input bg-card text-primary shadow-sm transition-all duration-300 hover:rotate-180 hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none sm:right-auto sm:left-1/2 sm:-translate-x-1/2"
          >
            <ArrowUpDown className="size-4 sm:hidden" aria-hidden="true" />

            <ArrowLeftRight
              className="hidden size-4 sm:block"
              aria-hidden="true"
            />
          </button>

          <Field label="To" icon={MapPin} className="pr-14 sm:pr-3 sm:pl-6">
            <input
              id="to-station"
              name="to"
              type="text"
              list="bd-stations"
              autoComplete="off"
              spellCheck={false}
              placeholder="Station or city"
              value={destination}
              onChange={(event) => {
                setDestination(event.target.value);
                setError(null);
              }}
              className={fieldInputClassName}
            />
          </Field>
        </div>

        <Field label="Date" icon={CalendarDays} className="max-sm:col-span-2">
          <input
            id="travel-date"
            name="date"
            type="date"
            min={today || undefined}
            value={travelDate}
            onFocus={updateToday}
            onClick={(event) => {
              try {
                event.currentTarget.showPicker?.();
              } catch {
                // Native date picker remains available.
              }
            }}
            onChange={(event) => {
              setTravelDate(event.target.value);
              setError(null);
            }}
            className={cn(
              fieldInputClassName,
              "cursor-pointer [color-scheme:light] dark:[color-scheme:dark]",
            )}
          />
        </Field>

        <div
          role="group"
          aria-label="Passengers"
          className={cn(fieldShellClassName, "max-sm:col-span-2")}
        >
          <Users
            className="size-[18px] shrink-0 text-primary"
            aria-hidden="true"
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <span className={fieldLabelClassName}>Passengers</span>

            <div className="flex h-6 w-full max-w-36 items-center justify-between">
              <StepButton
                label="Decrease passengers"
                disabled={passengers <= 1}
                onClick={() => changePassengers(-1)}
              >
                <Minus className="size-3.5" aria-hidden="true" />
              </StepButton>

              <span
                aria-live="polite"
                className="text-base font-semibold tabular-nums text-foreground"
              >
                {passengers}
              </span>

              <StepButton
                label="Increase passengers"
                disabled={passengers >= MAX_PASSENGERS}
                onClick={() => changePassengers(1)}
              >
                <Plus className="size-3.5" aria-hidden="true" />
              </StepButton>
            </div>
          </div>
        </div>

        <Button
          type="submit"
          className="col-span-2 mt-1 h-[3.5rem] w-full gap-2 rounded-xl px-7 text-base font-bold shadow-sm hover:bg-brand-strong focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card lg:col-span-1 lg:mt-0 lg:w-auto"
        >
          <Search aria-hidden="true" />
          Search Trains
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 flex min-w-0 items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />

          <span className="break-words">{error}</span>
        </p>
      ) : null}

      <div className="mt-4 border-t border-border pt-3.5">
        <p className="mb-2 text-center text-xs font-semibold text-muted-foreground sm:text-sm">
          Popular routes
        </p>

        <div className="flex flex-wrap justify-center gap-2">
          {popularRoutes.map((route, index) => {
            const selected = origin === route.from && destination === route.to;

            const isFirst = index === 0;

            return (
              <button
                key={`${route.from}-${route.to}`}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setOrigin(route.from);
                  setDestination(route.to);
                  setError(null);
                }}
                className={cn(
                  "inline-flex min-h-9 max-w-full items-center justify-center rounded-full border text-center text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none",
                  isFirst ? "px-4" : "px-2 sm:px-3.5",
                  isFirst ? "max-sm:w-full" : "max-sm:w-[calc(50%-0.25rem)]",
                  "sm:w-auto",
                  selected
                    ? "border-primary/50 bg-secondary text-secondary-foreground"
                    : "border-border bg-muted text-foreground hover:border-primary/40 hover:bg-secondary hover:text-secondary-foreground",
                )}
              >
                {route.from} → {route.to}
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
}
