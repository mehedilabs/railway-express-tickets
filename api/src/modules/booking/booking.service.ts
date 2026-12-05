import { ObjectId } from 'mongodb';

import { HttpError } from '../../lib/problem.ts';
import {
  readText,
  requireRecord,
  validationError,
} from '../../lib/validation.ts';
import type { UserRole } from '../users/user.model.ts';
import trainService from '../train/train.service.ts';
import {
  bookingCollection,
  toBookingDto,
  type Booking,
  type BookingDto,
} from './booking.model.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s\-()]{7,20}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PASSENGERS = 6;
const MAX_CONTACT_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;
const MAX_PHONE_LENGTH = 32;
const MAX_PASSENGER_NAME_LENGTH = 80;

export type BookingInput = {
  trainId: string;
  travelDate: string;
  contact: {
    fullName: string;
    email: string;
    phone: string;
  };
  passengers: { name: string }[];
};

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const date = new Date(value);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function validateBookingInput(body: unknown): BookingInput {
  const record = requireRecord(body, 'The booking details are missing.');

  const trainId = readText(record, 'trainId', 'Train', 64);

  const travelDate = readText(record, 'travelDate', 'Travel date', 32);

  if (!isValidDate(travelDate)) {
    throw validationError('Travel date must use the YYYY-MM-DD format.');
  }

  const contact = requireRecord(
    record.contact,
    'The contact details are missing.',
  );

  const fullName = readText(
    contact,
    'fullName',
    'Contact full name',
    MAX_CONTACT_NAME_LENGTH,
  );

  if (fullName.length < 2) {
    throw validationError('Contact full name must be at least 2 characters.');
  }

  const email = readText(
    contact,
    'email',
    'Contact email',
    MAX_EMAIL_LENGTH,
  ).toLowerCase();

  if (!EMAIL_PATTERN.test(email)) {
    throw validationError('Enter a valid email address.');
  }

  const phone = readText(contact, 'phone', 'Contact phone', MAX_PHONE_LENGTH);

  if (!PHONE_PATTERN.test(phone) || phone.replace(/\D/g, '').length < 7) {
    throw validationError('Enter a valid phone number.');
  }

  const passengerEntries = record.passengers;

  if (
    !Array.isArray(passengerEntries) ||
    passengerEntries.length < 1 ||
    passengerEntries.length > MAX_PASSENGERS
  ) {
    throw validationError(
      `Passengers must be between 1 and ${MAX_PASSENGERS}.`,
    );
  }

  const passengers = passengerEntries.map((entry, index) => {
    const label = `Passenger ${index + 1}`;
    const passenger = requireRecord(entry, `${label} details are missing.`);
    const name = readText(
      passenger,
      'name',
      `${label} name`,
      MAX_PASSENGER_NAME_LENGTH,
    );

    if (name.length < 2) {
      throw validationError(`${label} name must be at least 2 characters.`);
    }

    return { name };
  });

  return {
    trainId,
    travelDate,
    contact: { fullName, email, phone },
    passengers,
  };
}

async function createBooking(
  userId: string,
  body: unknown,
): Promise<BookingDto> {
  const input = validateBookingInput(body);

  // Only approved trains can be booked; legacy documents qualify.
  const train = await trainService.getPublicTrain(input.trainId);

  if (!train) {
    throw new HttpError(
      404,
      'RESOURCE_NOT_FOUND',
      'That train could not be found or is not open for booking.',
    );
  }

  const totalAmountMinor = train.fare.amountMinor * input.passengers.length;

  if (!Number.isSafeInteger(totalAmountMinor)) {
    throw new HttpError(
      400,
      'VALIDATION_FAILED',
      'The booking total could not be calculated.',
    );
  }

  const now = new Date();

  const document: Booking = {
    userId: new ObjectId(userId),
    trainId: train.id,
    travelDate: input.travelDate,
    contact: input.contact,
    passengers: input.passengers,
    train: {
      name: train.name,
      origin: train.origin,
      destination: train.destination,
      departureTime: train.departureTime,
      arrivalTime: train.arrivalTime,
      timezone: train.timezone,
      fare: train.fare,
    },
    totalAmountMinor,
    status: 'AWAITING_PAYMENT',
    createdAt: now,
    updatedAt: now,
  };

  const result = await bookingCollection.insertOne(document);

  const dto = toBookingDto({ ...document, _id: result.insertedId });

  if (!dto) {
    throw new HttpError(
      500,
      'INTERNAL_ERROR',
      'Something went wrong. Please try again.',
    );
  }

  return dto;
}

async function getBooking(
  actorId: string,
  role: UserRole,
  id: string,
): Promise<BookingDto> {
  let objectId: ObjectId;

  try {
    objectId = new ObjectId(id);
  } catch {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'That booking could not be found.');
  }

  const booking = await bookingCollection.findOne({ _id: objectId });

  if (!booking) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'That booking could not be found.');
  }

  const isOwner =
    booking.userId !== undefined &&
    String(booking.userId).toLowerCase() === actorId.toLowerCase();

  if (!isOwner && role !== 'ADMIN') {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You do not have permission to view that booking.',
    );
  }

  const dto = toBookingDto(booking);

  if (!dto) {
    throw new HttpError(
      500,
      'INTERNAL_ERROR',
      'Something went wrong. Please try again.',
    );
  }

  return dto;
}

const bookingService = {
  createBooking,
  getBooking,
};

export default bookingService;
