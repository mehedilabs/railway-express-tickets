"use client";

import {
  CircleAlert,
  ClipboardCheck,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Ticket,
  TrainFront,
  Trash2,
} from "lucide-react";
import { type FormEvent, useState } from "react";

import { FormField, fieldDescribedBy } from "@/components/auth/form-field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { adminApiFetch } from "@/lib/admin-api-client";
import { stations } from "@/lib/stations";
import { formatTaka, type Train } from "@/lib/train-types";
import { cn } from "@/lib/utils";

type TrainsManagerClientProps = {
  initialTrains: Train[];
  currentUserId: string;
  isAdmin: boolean;
};

type FormValues = {
  name: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  timezone: string;
  fareTaka: string;
  capacity: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

const MAX_FARE_MINOR = 100_000_000;
const MAX_CAPACITY = 100_000;

const emptyValues: FormValues = {
  name: "",
  origin: "",
  destination: "",
  departureTime: "",
  arrivalTime: "",
  timezone: "Asia/Dhaka",
  fareTaka: "",
  capacity: "",
};

const inputClassName =
  "h-11 rounded-xl border-border bg-background/60 px-3 text-base focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/70";

function toFormValues(train: Train): FormValues {
  return {
    name: train.name,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    timezone: train.timezone,
    fareTaka: (train.fare.amountMinor / 100).toFixed(2),
    capacity: String(train.capacity),
  };
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  const name = values.name.trim();
  if (!name) {
    errors.name = "Enter the train name.";
  } else if (name.length > 100) {
    errors.name = "Use 100 characters or fewer.";
  }

  const origin = values.origin.trim();
  const destination = values.destination.trim();

  if (!origin) {
    errors.origin = "Enter the origin station.";
  } else if (origin.length > 120) {
    errors.origin = "Use 120 characters or fewer.";
  }

  if (!destination) {
    errors.destination = "Enter the destination station.";
  } else if (destination.length > 120) {
    errors.destination = "Use 120 characters or fewer.";
  } else if (origin && origin.toLowerCase() === destination.toLowerCase()) {
    errors.destination = "Origin and destination must be different.";
  }

  if (!values.departureTime) {
    errors.departureTime = "Choose a departure time.";
  }

  if (!values.arrivalTime) {
    errors.arrivalTime = "Choose an arrival time.";
  }

  const timezone = values.timezone.trim();
  if (!timezone) {
    errors.timezone = "Enter the timezone.";
  } else if (timezone.length > 64) {
    errors.timezone = "Use 64 characters or fewer.";
  }

  const fare = Number(values.fareTaka);
  const fareMinor = Math.round(fare * 100);

  if (!values.fareTaka || !Number.isFinite(fare) || fare <= 0) {
    errors.fareTaka = "Enter a fare greater than zero.";
  } else if (fareMinor > MAX_FARE_MINOR) {
    errors.fareTaka = "That fare is too large.";
  }

  const capacity = Number(values.capacity);
  if (!values.capacity || !Number.isInteger(capacity) || capacity < 1) {
    errors.capacity = "Enter a whole number of seats.";
  } else if (capacity > MAX_CAPACITY) {
    errors.capacity = `Capacity must be ${MAX_CAPACITY} or fewer.`;
  }

  return errors;
}

function toRequestBody(values: FormValues) {
  return {
    name: values.name.trim(),
    origin: values.origin.trim(),
    destination: values.destination.trim(),
    departureTime: values.departureTime,
    arrivalTime: values.arrivalTime,
    timezone: values.timezone.trim(),
    fare: {
      amountMinor: Math.round(Number(values.fareTaka) * 100),
      currency: "BDT" as const,
    },
    capacity: Number(values.capacity),
  };
}

function readDetail(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const detail = (payload as { detail?: unknown }).detail;

    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
  }

  return fallback;
}

function StatusBadge({ status }: { status: Train["status"] }) {
  const pending = status === "PENDING";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase",
        pending
          ? "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          : "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          pending ? "bg-amber-500" : "bg-emerald-500",
        )}
      />
      {pending ? "Pending" : "Approved"}
    </span>
  );
}

function OwnerBadge({
  train,
  currentUserId,
}: {
  train: Train;
  currentUserId: string;
}) {
  if (train.ownerId === currentUserId) {
    return (
      <span className="inline-flex items-center rounded-full bg-gradient-to-r from-primary to-brand-strong px-2 py-0.5 text-[10px] font-bold tracking-wider text-primary-foreground uppercase shadow-xs">
        Yours
      </span>
    );
  }

  if (!train.ownerId) {
    return (
      <span className="text-xs text-muted-foreground">No owner</span>
    );
  }

  return <span className="text-xs text-muted-foreground">Other owner</span>;
}

function TrainFormFields({
  values,
  errors,
  onChange,
  disabled,
}: {
  values: FormValues;
  errors: FormErrors;
  onChange: (field: keyof FormValues, value: string) => void;
  disabled: boolean;
}) {
  return (
    <>
      <datalist id="train-stations">
        {stations.map((station) => (
          <option key={station} value={station} />
        ))}
      </datalist>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          id="train-name"
          label="Train name"
          error={errors.name}
          className="sm:col-span-2"
        >
          <Input
            id="train-name"
            name="name"
            type="text"
            placeholder="e.g. Express 101"
            value={values.name}
            disabled={disabled}
            onChange={(event) => onChange("name", event.target.value)}
            aria-invalid={Boolean(errors.name) || undefined}
            aria-describedby={fieldDescribedBy("train-name", errors.name)}
            className={inputClassName}
          />
        </FormField>

        <FormField id="train-origin" label="Origin" error={errors.origin}>
          <Input
            id="train-origin"
            name="origin"
            type="text"
            list="train-stations"
            autoComplete="off"
            placeholder="Station or city"
            value={values.origin}
            disabled={disabled}
            onChange={(event) => onChange("origin", event.target.value)}
            aria-invalid={Boolean(errors.origin) || undefined}
            aria-describedby={fieldDescribedBy("train-origin", errors.origin)}
            className={inputClassName}
          />
        </FormField>

        <FormField
          id="train-destination"
          label="Destination"
          error={errors.destination}
        >
          <Input
            id="train-destination"
            name="destination"
            type="text"
            list="train-stations"
            autoComplete="off"
            placeholder="Station or city"
            value={values.destination}
            disabled={disabled}
            onChange={(event) => onChange("destination", event.target.value)}
            aria-invalid={Boolean(errors.destination) || undefined}
            aria-describedby={fieldDescribedBy(
              "train-destination",
              errors.destination,
            )}
            className={inputClassName}
          />
        </FormField>

        <FormField
          id="train-departure"
          label="Departure time"
          error={errors.departureTime}
        >
          <Input
            id="train-departure"
            name="departureTime"
            type="time"
            value={values.departureTime}
            disabled={disabled}
            onChange={(event) => onChange("departureTime", event.target.value)}
            aria-invalid={Boolean(errors.departureTime) || undefined}
            aria-describedby={fieldDescribedBy(
              "train-departure",
              errors.departureTime,
            )}
            className={`${inputClassName} cursor-pointer [color-scheme:light] dark:[color-scheme:dark]`}
          />
        </FormField>

        <FormField
          id="train-arrival"
          label="Arrival time"
          error={errors.arrivalTime}
        >
          <Input
            id="train-arrival"
            name="arrivalTime"
            type="time"
            value={values.arrivalTime}
            disabled={disabled}
            onChange={(event) => onChange("arrivalTime", event.target.value)}
            aria-invalid={Boolean(errors.arrivalTime) || undefined}
            aria-describedby={fieldDescribedBy(
              "train-arrival",
              errors.arrivalTime,
            )}
            className={`${inputClassName} cursor-pointer [color-scheme:light] dark:[color-scheme:dark]`}
          />
        </FormField>

        <FormField id="train-timezone" label="Timezone" error={errors.timezone}>
          <Input
            id="train-timezone"
            name="timezone"
            type="text"
            placeholder="Asia/Dhaka"
            value={values.timezone}
            disabled={disabled}
            onChange={(event) => onChange("timezone", event.target.value)}
            aria-invalid={Boolean(errors.timezone) || undefined}
            aria-describedby={fieldDescribedBy("train-timezone", errors.timezone)}
            className={inputClassName}
          />
        </FormField>

        <FormField
          id="train-capacity"
          label="Seats per trip"
          error={errors.capacity}
        >
          <Input
            id="train-capacity"
            name="capacity"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_CAPACITY}
            placeholder="e.g. 100"
            value={values.capacity}
            disabled={disabled}
            onChange={(event) => onChange("capacity", event.target.value)}
            aria-invalid={Boolean(errors.capacity) || undefined}
            aria-describedby={fieldDescribedBy("train-capacity", errors.capacity)}
            className={inputClassName}
          />
        </FormField>

        <FormField
          id="train-fare"
          label="Fare per seat (৳)"
          error={errors.fareTaka}
        >
          <Input
            id="train-fare"
            name="fareTaka"
            type="number"
            inputMode="decimal"
            min={0.01}
            step={0.01}
            placeholder="e.g. 750.00"
            value={values.fareTaka}
            disabled={disabled}
            onChange={(event) => onChange("fareTaka", event.target.value)}
            aria-invalid={Boolean(errors.fareTaka) || undefined}
            aria-describedby={fieldDescribedBy("train-fare", errors.fareTaka)}
            className={inputClassName}
          />
        </FormField>
      </div>
    </>
  );
}

export function TrainsManagerClient({
  initialTrains,
  currentUserId,
  isAdmin,
}: TrainsManagerClientProps) {
  const [trains, setTrains] = useState<Train[]>(initialTrains);

  const [dialogMode, setDialogMode] = useState<"create" | "edit" | null>(null);
  const [editingTrain, setEditingTrain] = useState<Train | null>(null);
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Train | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const pendingCount = trains.filter((train) => train.status === "PENDING").length;
  const approvedCount = trains.length - pendingCount;

  function canManage(train: Train): boolean {
    return isAdmin || train.ownerId === currentUserId;
  }

  function openCreate() {
    setDialogMode("create");
    setEditingTrain(null);
    setValues(emptyValues);
    setErrors({});
    setSubmitError(null);
  }

  function openEdit(train: Train) {
    setDialogMode("edit");
    setEditingTrain(train);
    setValues(toFormValues(train));
    setErrors({});
    setSubmitError(null);
  }

  function closeDialog() {
    if (isSubmitting) {
      return;
    }

    setDialogMode(null);
    setEditingTrain(null);
    setSubmitError(null);
  }

  function updateField(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const nextErrors = validate(values);
    setErrors(nextErrors);

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      event.currentTarget
        .querySelector<HTMLInputElement>(`[name="${firstInvalidField}"]`)
        ?.focus();
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const isEdit = dialogMode === "edit" && editingTrain;
      const response = await adminApiFetch(
        isEdit ? `/api/v1/trains/${editingTrain.id}` : "/api/v1/trains",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(toRequestBody(values)),
        },
      );

      const payload: unknown = await response.json().catch(() => null);
      const data =
        payload && typeof payload === "object"
          ? (payload as { data?: unknown }).data
          : undefined;

      if (!response.ok || !data || typeof data !== "object") {
        const message = readDetail(
          payload,
          "We couldn't save that train. Please try again.",
        );
        setSubmitError(message);
        toast.add({ title: "Train not saved", description: message, type: "error" });
        return;
      }

      const saved = data as Train;

      setTrains((current) => {
        const exists = current.some((train) => train.id === saved.id);

        return exists
          ? current.map((train) => (train.id === saved.id ? saved : train))
          : [saved, ...current];
      });

      toast.add({
        title: isEdit ? "Train updated" : "Train created",
        description: isEdit
          ? `${saved.name} has been updated.`
          : `${saved.name} was added and is waiting for approval.`,
        type: "success",
      });

      setDialogMode(null);
      setEditingTrain(null);
    } catch {
      const message =
        "We couldn't save that train. Please check your connection and try again.";
      setSubmitError(message);
      toast.add({ title: "Train not saved", description: message, type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || isDeleting) {
      return;
    }

    const target = deleteTarget;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const response = await adminApiFetch(`/api/v1/trains/${target.id}`, {
        method: "DELETE",
        headers: { Accept: "application/json" },
      });

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message = readDetail(
          payload,
          "We couldn't delete that train. Please try again.",
        );
        setDeleteError(message);
        toast.add({ title: "Train not deleted", description: message, type: "error" });
        return;
      }

      setTrains((current) =>
        current.filter((train) => train.id !== target.id),
      );
      setDeleteTarget(null);
      toast.add({
        title: "Train deleted",
        description: `${target.name} has been removed.`,
        type: "success",
      });
    } catch {
      const message =
        "We couldn't delete that train. Please check your connection and try again.";
      setDeleteError(message);
      toast.add({ title: "Train not deleted", description: message, type: "error" });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ───────── Hero ───────── */}
      <section
        aria-labelledby="trains-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/12 via-card to-brand-strong/10 p-6 shadow-sm sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-primary/15 blur-3xl"
        />
        <TrainFront
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 size-44 -rotate-6 text-primary/[0.07] sm:size-56"
        />

        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-xs backdrop-blur">
              <TrainFront className="size-3.5" aria-hidden="true" />
              Operations
            </span>

            <h1
              id="trains-heading"
              className="mt-4 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl"
            >
              Train{" "}
              <span className="bg-gradient-to-r from-primary to-brand-strong bg-clip-text text-transparent">
                management
              </span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {isAdmin
                ? "Review every train in the system, edit any listing, and remove trains that should no longer run."
                : "Add trains for your fleet and track their approval status. You can edit or remove trains you created."}
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={openCreate}
            className="gap-2 rounded-xl px-5 font-semibold"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add train
          </Button>
        </div>
      </section>

      {/* ───────── Summary ───────── */}
      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card px-4 py-2.5">
          <TrainFront className="size-4 text-primary" aria-hidden="true" />
          <span className="font-semibold text-foreground">{trains.length}</span>
          total trains
        </span>
        <span className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card px-4 py-2.5">
          <ClipboardCheck className="size-4 text-amber-500" aria-hidden="true" />
          <span className="font-semibold text-foreground">{pendingCount}</span>
          pending approval
        </span>
        <span className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card px-4 py-2.5">
          <Ticket className="size-4 text-emerald-500" aria-hidden="true" />
          <span className="font-semibold text-foreground">{approvedCount}</span>
          approved
        </span>
      </div>

      {/* ───────── Train list ───────── */}
      <section
        aria-labelledby="train-list-heading"
        className="rounded-3xl border border-border/70 bg-card p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="train-list-heading"
              className="font-heading text-lg font-bold text-foreground"
            >
              All trains
            </h2>
            <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
              {trains.length} {trains.length === 1 ? "train" : "trains"} visible
              to operators
            </p>
          </div>
        </div>

        <div className="mt-5">
          {trains.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.03] p-10 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
                <TrainFront className="size-6" aria-hidden="true" />
              </span>
              <div>
                <p className="font-heading text-base font-bold text-foreground">
                  No trains yet
                </p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Create your first train to send it for approval.
                </p>
              </div>
              <Button
                type="button"
                onClick={openCreate}
                className="gap-2 rounded-xl font-semibold"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add train
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border/70 lg:block">
                <table className="w-full">
                  <caption className="sr-only">
                    Trains visible to operators
                  </caption>
                  <thead className="bg-gradient-to-r from-primary/[0.07] via-muted/60 to-muted/60 text-left text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">
                        Train
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Schedule
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Fare
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Owner
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {trains.map((train) => {
                      const manageable = canManage(train);

                      return (
                        <tr
                          key={train.id}
                          className="transition-colors hover:bg-primary/[0.04]"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <TrainFront className="size-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {train.name}
                                </p>
                                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                                  <MapPin className="size-3.5" aria-hidden="true" />
                                  {train.origin} → {train.destination}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="flex items-center gap-1 text-sm whitespace-nowrap text-muted-foreground">
                              <Clock className="size-3.5 text-primary" aria-hidden="true" />
                              <span className="font-medium text-foreground">
                                {train.departureTime}
                              </span>
                              <span aria-hidden="true">→</span>
                              <span className="font-medium text-foreground">
                                {train.arrivalTime}
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {train.timezone} · {train.capacity} seats
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-sm font-semibold whitespace-nowrap text-foreground">
                            {formatTaka(train.fare.amountMinor)}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={train.status} />
                          </td>
                          <td className="px-4 py-3.5">
                            <OwnerBadge
                              train={train}
                              currentUserId={currentUserId}
                            />
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex justify-end gap-2">
                              {manageable ? (
                                <>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openEdit(train)}
                                    className="gap-1.5 rounded-lg"
                                  >
                                    <Pencil className="size-3.5" aria-hidden="true" />
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => {
                                      setDeleteTarget(train);
                                      setDeleteError(null);
                                    }}
                                    className="gap-1.5 rounded-lg"
                                  >
                                    <Trash2 className="size-3.5" aria-hidden="true" />
                                    Delete
                                  </Button>
                                </>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  View only
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="grid grid-cols-1 gap-3 lg:hidden">
                {trains.map((train) => {
                  const manageable = canManage(train);

                  return (
                    <article
                      key={train.id}
                      className="rounded-2xl border border-border/70 p-4 transition-colors hover:border-primary/25"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <TrainFront className="size-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {train.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {train.origin} → {train.destination}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={train.status} />
                      </div>

                      <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-border/60 pt-3 text-xs">
                        <div>
                          <dt className="text-muted-foreground">Schedule</dt>
                          <dd className="mt-0.5 font-semibold text-foreground">
                            {train.departureTime} → {train.arrivalTime}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Fare</dt>
                          <dd className="mt-0.5 font-semibold text-foreground">
                            {formatTaka(train.fare.amountMinor)}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                        <OwnerBadge train={train} currentUserId={currentUserId} />
                        {manageable ? (
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEdit(train)}
                              className="gap-1.5 rounded-lg"
                            >
                              <Pencil className="size-3.5" aria-hidden="true" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                setDeleteTarget(train);
                                setDeleteError(null);
                              }}
                              className="gap-1.5 rounded-lg"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Delete
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            View only
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* ───────── Add / edit dialog ───────── */}
      <Dialog open={dialogMode !== null} onOpenChange={closeDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {dialogMode === "edit" ? "Edit train" : "Add a new train"}
            </DialogTitle>
            <DialogDescription>
              {dialogMode === "edit"
                ? "Update the train details. Approval status and ownership stay unchanged."
                : "New trains are sent for administrator approval before passengers can see them."}
            </DialogDescription>
          </DialogHeader>

          <form
            noValidate
            aria-busy={isSubmitting}
            onSubmit={handleSubmit}
            className="mt-2 space-y-4"
          >
            {submitError ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm font-medium text-destructive"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {submitError}
              </p>
            ) : null}

            <TrainFormFields
              values={values}
              errors={errors}
              onChange={updateField}
              disabled={isSubmitting}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeDialog}
                disabled={isSubmitting}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="gap-2 rounded-xl font-semibold"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : dialogMode === "edit" ? (
                  "Save changes"
                ) : (
                  "Create train"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ───────── Delete confirmation ───────── */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 aria-hidden="true" />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete this train?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? (
                <>
                  <span className="font-semibold text-foreground">
                    {deleteTarget.name}
                  </span>{" "}
                  will be permanently removed. Passengers will no longer be
                  able to find or book it.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deleteError ? (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {deleteError}
            </p>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={confirmDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                "Delete train"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function TrainsManagerSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
      <div className="h-40 rounded-3xl bg-muted" />
      <div className="h-14 rounded-2xl bg-muted" />
      <div className="h-96 rounded-3xl bg-muted" />
    </div>
  );
}
