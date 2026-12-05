import { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export type BookingContact = {
  fullName: string;
  email: string;
  phone: string;
};

export type BookingPassenger = {
  name: string;
};

export type BookingTrainSnapshot = {
  name: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  timezone: string;
  fare: {
    amountMinor: number;
    currency: 'BDT';
  };
};

export interface Booking {
  _id?: ObjectId;
  userId: ObjectId;
  trainId: string;
  travelDate: string;
  contact: BookingContact;
  passengers: BookingPassenger[];

  // Snapshot of the train when the booking was created so the payment page
  // stays stable even if the train is edited later.
  train: BookingTrainSnapshot;

  totalAmountMinor: number;
  status: 'AWAITING_PAYMENT';

  createdAt: Date;
  updatedAt: Date;
}

export type BookingDto = {
  id: string;
  userId: string;
  trainId: string;
  travelDate: string;
  contact: BookingContact;
  passengers: BookingPassenger[];
  train: BookingTrainSnapshot;
  totalAmountMinor: number;
  status: string;
  createdAt: string;
};

export const bookingCollection = db.collection<Booking>('bookings');

export function toBookingDto(booking: Booking): BookingDto | null {
  if (booking._id === undefined) {
    return null;
  }

  return {
    id: String(booking._id),
    userId: String(booking.userId),
    trainId: booking.trainId,
    travelDate: booking.travelDate,
    contact: {
      fullName: booking.contact.fullName,
      email: booking.contact.email,
      phone: booking.contact.phone,
    },
    passengers: booking.passengers.map((passenger) => ({ name: passenger.name })),
    train: {
      name: booking.train.name,
      origin: booking.train.origin,
      destination: booking.train.destination,
      departureTime: booking.train.departureTime,
      arrivalTime: booking.train.arrivalTime,
      timezone: booking.train.timezone,
      fare: {
        amountMinor: booking.train.fare.amountMinor,
        currency: booking.train.fare.currency,
      },
    },
    totalAmountMinor: booking.totalAmountMinor,
    status: booking.status,
    createdAt: booking.createdAt.toISOString(),
  };
}
