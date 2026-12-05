"use client";

import {
  ArrowRight,
  CalendarDays,
  CircleAlert,
  Clock,
  Loader2,
  MapPin,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";

import { FormField, fieldDescribedBy } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminApiFetch } from "@/lib/admin-api-client";
import { getLocalDateString } from "@/lib/date";
import { formatTaka, formatTravelDate, type Train } from "@/lib/train-types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s\-()]{7,20}$/;

type ContactValues = {
  fullName: string;
  email: string;
  phone: string;
};

type BookingErrors = Partial<Record<"travelDate" | keyof ContactValues, string>> &
  Partial<Record<`passenger${number}`, string>>;

const inputClassName =
  "h-11 rounded-xl border-border bg-background/60 px-3 text-base focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/70";

type ContactErrors = Partial<Record<keyof ContactValues, string>>;

function validateContact(values: ContactValues): ContactErrors {
  const errors: ContactErrors = {};

  if (values.fullName.trim().length < 2) {
    errors.fullName = "Enter the contact's full name.";
  }

  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  const phone = values.phone.trim();

  if (!PHONE_PATTERN.test(phone) || phone.replace(/\D/g, "").length < 7) {
    errors.phone = "Enter a valid phone number.";
  }

  return errors;
}

export function BookingForm({
  train,
  initialDate,
  passengerCount,
  user,
}: {
  train: Train;
  initialDate: string;
  passengerCount: number;
  user: { name: string; email: string };
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [travelDate, setTravelDate] = useState(initialDate);
  const [contact, setContact] = useState<ContactValues>({
    fullName: user.name,
    email: user.email,
    phone: "",
  });
  const [passengerNames, setPassengerNames] = useState<string[]>(() =>
    Array.from({ length: passengerCount }, () => ""),
  );
  const [errors, setErrors] = useState<BookingErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateContact(field: keyof ContactValues, value: string) {
    setContact((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function updatePassenger(index: number, value: string) {
    setPassengerNames((current) =>
      current.map((name, position) => (position === index ? value : name)),
    );
    setErrors((current) => ({
      ...current,
      [`passenger${index}`]: undefined,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const nextErrors: BookingErrors = {};

    if (!travelDate) {
      nextErrors.travelDate = "Choose your travel date.";
    } else if (travelDate < getLocalDateString()) {
      nextErrors.travelDate = "Please choose today or a future date.";
    }

    Object.assign(nextErrors, validateContact(contact));

    passengerNames.forEach((name, index) => {
      if (name.trim().length < 2) {
        nextErrors[`passenger${index}`] = "Enter the passenger's full name.";
      }
    });

    setErrors(nextErrors);

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      formRef.current
        ?.querySelector<HTMLInputElement>(`[name="${firstInvalidField}"]`)
        ?.focus();
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await adminApiFetch("/api/v1/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          trainId: train.id,
          travelDate,
          contact: {
            fullName: contact.fullName.trim(),
            email: contact.email.trim(),
            phone: contact.phone.trim(),
          },
          passengers: passengerNames.map((name) => ({ name: name.trim() })),
        }),
      });

      const payload: unknown = await response.json().catch(() => null);
      const data =
        payload && typeof payload === "object"
          ? (payload as { data?: unknown }).data
          : undefined;
      const bookingId =
        data && typeof data === "object" && typeof (data as { id?: unknown }).id === "string"
          ? (data as { id: string }).id
          : null;

      if (!response.ok || !bookingId) {
        const detail =
          payload && typeof payload === "object"
            ? (payload as { detail?: unknown }).detail
            : undefined;

        setSubmitError(
          typeof detail === "string" && detail.trim()
            ? detail
            : "We couldn't save your booking. Please try again.",
        );
        return;
      }

      router.push(`/payment/${bookingId}`);
    } catch {
      setSubmitError(
        "We couldn't save your booking. Please check your connection and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const totalAmountMinor = train.fare.amountMinor * passengerCount;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* ───────── Booking form ───────── */}
      <section
        aria-labelledby="booking-form-heading"
        className="rounded-3xl border border-border/70 bg-card p-4 shadow-sm sm:p-6"
      >
        <h1
          id="booking-form-heading"
          className="font-heading text-2xl leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl"
        >
          Passenger details
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Enter the contact person and every traveller&apos;s name exactly as
          shown on the ticket.
        </p>

        <form
          ref={formRef}
          noValidate
          aria-busy={isSubmitting}
          onSubmit={handleSubmit}
          className="mt-6 space-y-6"
        >
          {submitError ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm font-medium text-destructive"
            >
              <CircleAlert
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              {submitError}
            </p>
          ) : null}

          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
              <Ticket className="size-4 text-primary" aria-hidden="true" />
              Travel date
            </h2>

            <FormField
              id="booking-date"
              label="Departure date"
              error={errors.travelDate}
            >
              <Input
                id="booking-date"
                name="travelDate"
                type="date"
                min={getLocalDateString()}
                value={travelDate}
                disabled={isSubmitting}
                onChange={(event) => {
                  setTravelDate(event.target.value);
                  setErrors((current) => ({
                    ...current,
                    travelDate: undefined,
                  }));
                }}
                aria-invalid={Boolean(errors.travelDate) || undefined}
                aria-describedby={fieldDescribedBy(
                  "booking-date",
                  errors.travelDate,
                )}
                className={`${inputClassName} cursor-pointer [color-scheme:light] dark:[color-scheme:dark]`}
              />
            </FormField>
          </div>

          <div className="space-y-4 border-t border-border/60 pt-5">
            <h2 className="flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              Contact information
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="booking-full-name"
                label="Full name"
                error={errors.fullName}
              >
                <Input
                  id="booking-full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Contact full name"
                  value={contact.fullName}
                  disabled={isSubmitting}
                  onChange={(event) =>
                    updateContact("fullName", event.target.value)
                  }
                  aria-invalid={Boolean(errors.fullName) || undefined}
                  aria-describedby={fieldDescribedBy(
                    "booking-full-name",
                    errors.fullName,
                  )}
                  className={inputClassName}
                />
              </FormField>

              <FormField
                id="booking-email"
                label="Email address"
                error={errors.email}
              >
                <Input
                  id="booking-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={contact.email}
                  disabled={isSubmitting}
                  onChange={(event) => updateContact("email", event.target.value)}
                  aria-invalid={Boolean(errors.email) || undefined}
                  aria-describedby={fieldDescribedBy(
                    "booking-email",
                    errors.email,
                  )}
                  className={inputClassName}
                />
              </FormField>

              <FormField
                id="booking-phone"
                label="Phone number"
                error={errors.phone}
              >
                <Input
                  id="booking-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                  value={contact.phone}
                  disabled={isSubmitting}
                  onChange={(event) => updateContact("phone", event.target.value)}
                  aria-invalid={Boolean(errors.phone) || undefined}
                  aria-describedby={fieldDescribedBy(
                    "booking-phone",
                    errors.phone,
                  )}
                  className={inputClassName}
                />
              </FormField>
            </div>
          </div>

          <div className="space-y-4 border-t border-border/60 pt-5">
            <h2 className="flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
              <Users className="size-4 text-primary" aria-hidden="true" />
              Passengers ({passengerNames.length})
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {passengerNames.map((name, index) => (
                <FormField
                  key={index}
                  id={`passenger-${index}`}
                  label={`Passenger ${index + 1} name`}
                  error={errors[`passenger${index}`]}
                >
                  <Input
                    id={`passenger-${index}`}
                    name={`passenger${index}`}
                    type="text"
                    autoComplete="off"
                    placeholder="Name as on ID"
                    value={name}
                    disabled={isSubmitting}
                    onChange={(event) =>
                      updatePassenger(index, event.target.value)
                    }
                    aria-invalid={Boolean(errors[`passenger${index}`]) || undefined}
                    aria-describedby={fieldDescribedBy(
                      `passenger-${index}`,
                      errors[`passenger${index}`],
                    )}
                    className={inputClassName}
                  />
                </FormField>
              ))}
            </div>
          </div>

          <div className="border-t border-border/60 pt-5">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-11 w-full gap-2 rounded-xl text-sm font-semibold hover:bg-brand-strong focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Saving your booking…
                </>
              ) : (
                <>
                  Continue to payment
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
        </form>
      </section>

      {/* ───────── Trip summary ───────── */}
      <aside
        aria-labelledby="trip-summary-heading"
        className="h-fit rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/10 via-card to-brand-strong/10 p-5 shadow-sm lg:sticky lg:top-6"
      >
        <h2
          id="trip-summary-heading"
          className="flex items-center gap-2 font-heading text-base font-bold text-foreground"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <TrainFront className="size-4" aria-hidden="true" />
          </span>
          Trip summary
        </h2>

        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          <span className="font-semibold text-foreground">{train.name}</span>
          <br />
          {train.origin} → {train.destination}
        </p>

        <dl className="mt-4 space-y-2.5 border-t border-border/60 pt-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="size-4 text-primary" aria-hidden="true" />
              Departure
            </dt>
            <dd className="font-semibold text-foreground">
              {train.departureTime}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="size-4 text-primary" aria-hidden="true" />
              Arrival
            </dt>
            <dd className="font-semibold text-foreground">{train.arrivalTime}</dd>
          </div>

          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <CalendarDays className="size-4 text-primary" aria-hidden="true" />
              Date
            </dt>
            <dd className="font-semibold text-foreground">
              {travelDate ? formatTravelDate(travelDate) : "Not chosen yet"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="size-4 text-primary" aria-hidden="true" />
              Passengers
            </dt>
            <dd className="font-semibold text-foreground">{passengerCount}</dd>
          </div>
        </dl>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-4">
          <span className="text-sm font-semibold text-muted-foreground">
            Total fare
          </span>
          <span className="font-heading text-2xl leading-none font-extrabold tracking-tight text-primary">
            {formatTaka(totalAmountMinor)}
          </span>
        </div>

        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          Fare is {formatTaka(train.fare.amountMinor)} per seat. Payment happens
          on the next step.
        </p>
      </aside>
    </div>
  );
}
