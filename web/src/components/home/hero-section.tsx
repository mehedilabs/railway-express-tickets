import { ShieldCheck } from "lucide-react";

import { TrainSearchForm } from "./train-search-form";

function RailwayVisual() {
  return (
    <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
      <div className="relative aspect-[5/4] overflow-hidden rounded-3xl bg-primary p-5 sm:p-7">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 480"
          fill="none"
          className="pointer-events-none absolute inset-0 h-full w-full text-primary-foreground/10"
        >
          <path
            d="M-40 350C120 190 290 470 660 100"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="7 12"
          />
          <circle cx="118" cy="282" r="5" fill="currentColor" />
          <circle cx="402" cy="244" r="5" fill="currentColor" />
          <circle cx="560" cy="152" r="5" fill="currentColor" />
        </svg>

        <div className="relative flex h-full flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-primary-foreground/80">
              A calmer way to travel
            </span>
            <span className="rounded-full border border-primary-foreground/20 px-3 py-1 text-xs font-medium text-primary-foreground/80">
              Railway Express
            </span>
          </div>

          <svg
            role="img"
            aria-label="Illustration of a Railway Express train travelling along a track"
            viewBox="0 0 640 380"
            className="w-full"
          >
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-primary-foreground/25"
            >
              <path d="M18 350H622" />
              <path d="M18 368H622" strokeDasharray="8 12" />
            </g>

            <path
              d="M88 250v-70c0-30 24-54 54-54h242c44 0 82 26 100 66l18 41c4 10 6 20 6 31v37c0 14-11 25-25 25H113c-14 0-25-11-25-25v-51Z"
              className="fill-primary-foreground"
            />
            <rect
              x="96"
              y="238"
              width="410"
              height="10"
              rx="5"
              className="fill-secondary"
            />

            <g className="fill-primary">
              <rect x="148" y="158" width="58" height="48" rx="10" />
              <rect x="224" y="158" width="58" height="48" rx="10" />
              <rect x="300" y="158" width="58" height="48" rx="10" />
              <rect x="376" y="158" width="52" height="48" rx="10" />
              <rect x="446" y="158" width="34" height="48" rx="10" />
            </g>

            <path
              d="M460 210c18 0 33 10 40 25h-40v-25Z"
              className="fill-secondary"
            />
            <circle cx="500" cy="232" r="8" className="fill-secondary" />

            <g className="fill-primary-foreground">
              <circle cx="176" cy="326" r="27" />
              <circle cx="450" cy="326" r="27" />
            </g>
            <g className="fill-primary">
              <circle cx="176" cy="326" r="12" />
              <circle cx="450" cy="326" r="12" />
            </g>
          </svg>

          <div className="flex items-center gap-3 text-xs font-medium text-primary-foreground/70">
            <span className="h-px flex-1 bg-primary-foreground/20" />
            <span>Ready when you are</span>
            <span className="h-px flex-1 bg-primary-foreground/20" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem]"
      >
        <svg
          viewBox="0 0 1440 544"
          fill="none"
          className="h-full w-full text-primary/5"
        >
          <path
            d="M-120 390C160 180 390 520 760 300C1030 136 1200 190 1560 40"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="8 14"
          />
          <circle cx="240" cy="286" r="7" fill="currentColor" />
          <circle cx="760" cy="300" r="7" fill="currentColor" />
          <circle cx="1200" cy="160" r="7" fill="currentColor" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-10 sm:px-6 sm:pt-14 sm:pb-14 lg:px-8 lg:pt-16 lg:pb-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Travel with confidence
            </span>

            <h1 className="mt-5 max-w-2xl text-4xl leading-[1.08] font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Your Journey Starts Here.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Book train tickets easily and travel across Bangladesh with
              comfort and confidence.
            </p>
          </div>

          <RailwayVisual />
        </div>

        <div className="mt-8 sm:mt-10 lg:mt-12">
          <TrainSearchForm />
        </div>
      </div>
    </section>
  );
}
