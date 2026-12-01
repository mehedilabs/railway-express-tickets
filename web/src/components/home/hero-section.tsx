"use client";

import { Clock, ShieldCheck, Ticket } from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import { TrainSearchForm } from "./train-search-form";

const SLIDE_INTERVAL_MS = 5000;

// `position` decides which part of the photo stays visible when it is cropped
// (mostly on phones). Format: "horizontal vertical". Adjust per photo.
const slides = [
  {
    src: "/images/hero/train-1.jpg",
    alt: "A passenger train travelling through the Bangladesh countryside",
    caption: "Green landscapes, one ticket away",
    position: "72% 50%",
  },
  {
    src: "/images/hero/train-2.jpg",
    alt: "A train moving along a railway line in Bangladesh",
    caption: "Connecting cities across Bangladesh",
    position: "50% 50%",
  },
  {
    src: "/images/hero/train-3.jpg",
    alt: "A railway station platform in Bangladesh",
    caption: "Comfortable journeys, every day",
    position: "50% 50%",
  },
] as const;

const highlights = [
  { icon: Ticket, label: "Easy booking" },
  { icon: Clock, label: "Instant e-ticket" },
  { icon: ShieldCheck, label: "Safe & secure" },
] as const;

function HeroSlider() {
  const [index, setIndex] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (shouldReduceMotion) return;

    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [index, shouldReduceMotion]);

  const slide = slides[index];

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0">
        <AnimatePresence initial={false}>
          <motion.div
            key={slide.src}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeInOut" }}
          >
            <Image
              src={slide.src}
              alt=""
              fill
              sizes="100vw"
              loading="eager"
              className="object-cover"
              style={{ objectPosition: slide.position }}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Neutral black overlays keep the photo's real colors */}
      <div aria-hidden="true" className="absolute inset-0 bg-black/20" />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/25 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/60 to-transparent"
      />

      {/* Caption and dots */}
      <div className="absolute inset-x-0 bottom-20 z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <p className="min-w-0 flex-1 text-sm font-medium text-white drop-shadow">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={slide.caption}
              className="block truncate"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.25 }}
            >
              {slide.caption}
            </motion.span>
          </AnimatePresence>
        </p>

        {/* Dark pill, so the dots are visible on any photo */}
        <div
          className="flex shrink-0 items-center rounded-full border border-white/20 bg-black/45 px-1.5 py-0.5 shadow-lg backdrop-blur-md"
          role="group"
          aria-label="Choose hero photograph"
        >
          {slides.map((item, dotIndex) => (
            <button
              key={item.src}
              type="button"
              aria-label={`Show photo ${dotIndex + 1}`}
              aria-pressed={dotIndex === index}
              onClick={() => setIndex(dotIndex)}
              className="flex h-8 w-7 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              <span
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  dotIndex === index
                    ? "w-6 bg-highlight"
                    : "w-2 bg-white/60 hover:bg-white",
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HeroSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="min-w-0 overflow-hidden bg-background">
        <div className="relative isolate min-w-0 overflow-hidden bg-neutral-900">
          <HeroSlider />

          <div className="relative z-10 mx-auto max-w-6xl px-4 pt-10 pb-32 sm:px-6 sm:pt-14 sm:pb-32 lg:px-8 lg:pt-16">
            <motion.span
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex max-w-full items-center gap-2 rounded-full bg-highlight px-3.5 py-1.5 text-xs font-bold text-highlight-foreground"
            >
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              Travel with confidence
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mt-5 max-w-3xl text-4xl leading-[1.08] font-extrabold tracking-tight break-words text-white drop-shadow-sm sm:text-5xl lg:text-6xl"
            >
              Your Journey
              <span className="block text-highlight">Starts Here.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-5 max-w-xl text-base leading-7 text-white/90 sm:text-lg"
            >
              Book train tickets easily and travel across Bangladesh with
              comfort and confidence.
            </motion.p>

            <motion.ul
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="mt-6 flex min-w-0 flex-wrap gap-2"
            >
              {highlights.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm sm:text-sm"
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </motion.ul>
          </div>
        </div>

        <div className="relative z-20 mx-auto -mt-16 max-w-6xl min-w-0 px-4 pb-8 sm:px-6 sm:pb-10 lg:px-8">
          <TrainSearchForm />
        </div>
      </section>
    </MotionConfig>
  );
}
