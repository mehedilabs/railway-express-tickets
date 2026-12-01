"use client";

import {
  ArrowLeftRight,
  CalendarDays,
  MapPin,
  Minus,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const fieldClassName =
  "h-12 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none";

const fieldIconClassName =
  "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground";

export function TrainSearchForm() {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [passengers, setPassengers] = useState(1);

  function swapStations() {
    setOrigin(destination);
    setDestination(origin);
  }

  function clampPassengers(value: number) {
    return Math.max(1, Number.isFinite(value) ? value : 1);
  }

  function changePassengers(delta: number) {
    setPassengers((current) => clampPassengers(current + delta));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <form
      aria-label="Search trains"
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-card p-3 sm:p-4 lg:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,0.9fr)_9.5rem_auto] lg:items-end">
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end lg:contents">
          <div className="min-w-0">
            <label
              htmlFor="from-station"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              From Station
            </label>
            <div className="relative">
              <MapPin className={fieldIconClassName} aria-hidden="true" />
              <input
                id="from-station"
                name="from"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter station or city"
                value={origin}
                onChange={(event) => setOrigin(event.target.value)}
                className={fieldClassName}
              />
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Swap origin and destination stations"
            onClick={swapStations}
            className="size-11 justify-self-center rounded-xl border-input bg-card text-muted-foreground hover:text-foreground focus-visible:ring-ring/70"
          >
            <ArrowLeftRight aria-hidden="true" />
          </Button>

          <div className="min-w-0">
            <label
              htmlFor="to-station"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              To Station
            </label>
            <div className="relative">
              <MapPin className={fieldIconClassName} aria-hidden="true" />
              <input
                id="to-station"
                name="to"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter station or city"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                className={fieldClassName}
              />
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="travel-date"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Travel Date
          </label>
          <div className="relative">
            <CalendarDays className={fieldIconClassName} aria-hidden="true" />
            <input
              id="travel-date"
              name="date"
              type="date"
              value={travelDate}
              onChange={(event) => setTravelDate(event.target.value)}
              className={cn(fieldClassName, "pr-1")}
            />
          </div>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="passengers"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Passengers
          </label>
          <div className="flex h-12 items-center rounded-xl border border-input bg-card transition focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/70">
            <Users
              className="ml-3 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="passengers"
              name="passengers"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={passengers}
              onChange={(event) => {
                const nextValue = Number.parseInt(event.target.value, 10);
                setPassengers(clampPassengers(nextValue));
              }}
              className="min-w-0 flex-1 appearance-none bg-transparent px-1 text-center text-base font-semibold text-foreground focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button
              type="button"
              aria-label="Decrease passengers"
              disabled={passengers <= 1}
              onClick={() => changePassengers(-1)}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Increase passengers"
              onClick={() => changePassengers(1)}
              className="mr-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <Button
          type="submit"
          className="h-12 w-full gap-2 rounded-xl px-6 text-base font-semibold hover:bg-brand-strong focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:col-span-2 lg:col-span-1 lg:w-auto"
        >
          <Search aria-hidden="true" />
          Search Trains
        </Button>
      </div>
    </form>
  );
}
