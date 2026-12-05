export type TrainStatus = "PENDING" | "APPROVED";

export type Train = {
  id: string;
  name: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  timezone: string;
  fare: {
    amountMinor: number;
    currency: "BDT";
  };
  capacity: number;
  confirmedCount: number;
  status: TrainStatus;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BookingContact = {
  fullName: string;
  email: string;
  phone: string;
};

export type BookingPassenger = {
  name: string;
};

export type Booking = {
  id: string;
  userId: string;
  trainId: string;
  travelDate: string;
  contact: BookingContact;
  passengers: BookingPassenger[];
  train: {
    name: string;
    origin: string;
    destination: string;
    departureTime: string;
    arrivalTime: string;
    timezone: string;
    fare: {
      amountMinor: number;
      currency: "BDT";
    };
  };
  totalAmountMinor: number;
  status: string;
  createdAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFare(value: unknown): value is Train["fare"] {
  return (
    isRecord(value) &&
    typeof value.amountMinor === "number" &&
    value.currency === "BDT"
  );
}

export function isTrain(value: unknown): value is Train {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.origin === "string" &&
    typeof value.destination === "string" &&
    typeof value.departureTime === "string" &&
    typeof value.arrivalTime === "string" &&
    typeof value.timezone === "string" &&
    isFare(value.fare) &&
    typeof value.capacity === "number" &&
    typeof value.confirmedCount === "number" &&
    (value.status === "PENDING" || value.status === "APPROVED") &&
    (value.ownerId === null || typeof value.ownerId === "string") &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

export function isBooking(value: unknown): value is Booking {
  if (!isRecord(value)) {
    return false;
  }

  const train = value.train;
  const contact = value.contact;

  return (
    typeof value.id === "string" &&
    typeof value.userId === "string" &&
    typeof value.trainId === "string" &&
    typeof value.travelDate === "string" &&
    isRecord(contact) &&
    typeof contact.fullName === "string" &&
    typeof contact.email === "string" &&
    typeof contact.phone === "string" &&
    Array.isArray(value.passengers) &&
    value.passengers.every(
      (passenger) =>
        isRecord(passenger) && typeof passenger.name === "string",
    ) &&
    isRecord(train) &&
    typeof train.name === "string" &&
    typeof train.origin === "string" &&
    typeof train.destination === "string" &&
    typeof train.departureTime === "string" &&
    typeof train.arrivalTime === "string" &&
    typeof train.timezone === "string" &&
    isFare(train.fare) &&
    typeof value.totalAmountMinor === "number" &&
    typeof value.status === "string" &&
    typeof value.createdAt === "string"
  );
}

export function formatTaka(amountMinor: number): string {
  return `৳${(amountMinor / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const travelDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

// Accepts the YYYY-MM-DD value stored on bookings without timezone drift.
export function formatTravelDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) {
    return value;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return Number.isNaN(date.getTime()) ? value : travelDateFormatter.format(date);
}
