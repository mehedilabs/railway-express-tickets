import { ObjectId, type Filter } from 'mongodb';

import { HttpError } from '../../lib/problem.ts';
import {
  readPositiveInteger,
  readText,
  requireRecord,
  validationError,
} from '../../lib/validation.ts';
import type { UserRole } from '../users/user.model.ts';
import {
  effectiveTrainStatus,
  toTrainDto,
  trainCollection,
  type Train,
  type TrainDto,
} from './train.model.ts';

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_NAME_LENGTH = 100;
const MAX_STATION_LENGTH = 120;
const MAX_TIMEZONE_LENGTH = 64;
const MAX_FARE_MINOR = 100_000_000;
const MAX_CAPACITY = 100_000;

// Legacy documents carry no status, so anything not explicitly pending is
// publicly visible.
const APPROVED_FILTER: Filter<Train> = { status: { $ne: 'PENDING' } };

export type TrainInput = {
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
  capacity: number;
};

function readTime(
  record: Record<string, unknown>,
  field: string,
  label: string,
): string {
  const value = readText(record, field, label, 32);

  if (!TIME_PATTERN.test(value)) {
    throw validationError(`${label} must use the 24-hour HH:MM format.`);
  }

  return value;
}

export function validateTrainInput(body: unknown): TrainInput {
  const record = requireRecord(body, 'The train details are missing.');

  const name = readText(record, 'name', 'Train name', MAX_NAME_LENGTH);
  const origin = readText(record, 'origin', 'Origin station', MAX_STATION_LENGTH);
  const destination = readText(
    record,
    'destination',
    'Destination station',
    MAX_STATION_LENGTH,
  );

  if (origin.toLowerCase() === destination.toLowerCase()) {
    throw validationError('Origin and destination must be different stations.');
  }

  const departureTime = readTime(record, 'departureTime', 'Departure time');
  const arrivalTime = readTime(record, 'arrivalTime', 'Arrival time');
  const timezone = readText(record, 'timezone', 'Timezone', MAX_TIMEZONE_LENGTH);

  const fare = requireRecord(record.fare, 'The fare details are missing.');
  const amountMinor = readPositiveInteger(
    fare,
    'amountMinor',
    'Fare amount',
    MAX_FARE_MINOR,
  );

  if (fare.currency !== 'BDT') {
    throw validationError('Fare currency must be BDT.');
  }

  const capacity = readPositiveInteger(
    record,
    'capacity',
    'Capacity',
    MAX_CAPACITY,
  );

  return {
    name,
    origin,
    destination,
    departureTime,
    arrivalTime,
    timezone,
    fare: { amountMinor, currency: 'BDT' },
    capacity,
  };
}

function toDto(train: Train | null): TrainDto {
  const dto = train ? toTrainDto(train) : null;

  if (!dto) {
    throw new HttpError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
  }

  return dto;
}

async function findTrainById(id: string): Promise<Train | null> {
  // Demo documents store their ids as strings while new documents use
  // ObjectIds, so a hex-shaped id must match either representation.
  const filter: Filter<Train> = OBJECT_ID_PATTERN.test(id)
    ? { _id: { $in: [id, new ObjectId(id)] } }
    : { _id: id };

  return trainCollection.findOne(filter);
}

async function requireExistingTrain(id: string): Promise<Train> {
  const train = await findTrainById(id);

  if (!train || train._id === undefined) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'That train could not be found.');
  }

  return train;
}

// Operators may only act on trains they created; administrators may act on
// any train, including legacy documents that have no owner.
async function requireManageableTrain(
  actorId: string,
  role: UserRole,
  id: string,
): Promise<Train> {
  const train = await requireExistingTrain(id);

  const isOwner =
    train.ownerId !== undefined &&
    String(train.ownerId).toLowerCase() === actorId.toLowerCase();

  if (role !== 'ADMIN' && !isOwner) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      'You can only manage trains that you created.',
    );
  }

  return train;
}

async function listPublicTrains(): Promise<TrainDto[]> {
  const trains = await trainCollection
    .find(APPROVED_FILTER)
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return trains.map((train) => toDto(train));
}

async function getPublicTrain(id: string): Promise<TrainDto | null> {
  const train = await findTrainById(id);

  if (!train || effectiveTrainStatus(train) !== 'APPROVED') {
    return null;
  }

  return toDto(train);
}

async function listAllTrains(): Promise<TrainDto[]> {
  const trains = await trainCollection
    .find()
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return trains.map((train) => toDto(train));
}

async function listPendingTrains(): Promise<TrainDto[]> {
  const trains = await trainCollection
    .find({ status: 'PENDING' })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return trains.map((train) => toDto(train));
}

async function createTrain(
  actorId: string,
  body: unknown,
): Promise<TrainDto> {
  const input = validateTrainInput(body);
  const now = new Date();

  const document: Train = {
    ...input,
    confirmedCount: 0,
    status: 'PENDING',
    ownerId: new ObjectId(actorId),
    createdAt: now,
    updatedAt: now,
  };

  const result = await trainCollection.insertOne(document);

  return toDto({ ...document, _id: result.insertedId });
}

async function updateTrain(
  actorId: string,
  role: UserRole,
  id: string,
  body: unknown,
): Promise<TrainDto> {
  const input = validateTrainInput(body);
  const train = await requireManageableTrain(actorId, role, id);
  const now = new Date();

  const updated = await trainCollection.findOneAndUpdate(
    { _id: train._id },
    { $set: { ...input, updatedAt: now } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'That train could not be found.');
  }

  return toDto(updated);
}

async function deleteTrain(
  actorId: string,
  role: UserRole,
  id: string,
): Promise<{ id: string }> {
  const train = await requireManageableTrain(actorId, role, id);

  const result = await trainCollection.deleteOne({ _id: train._id });

  if (result.deletedCount === 0) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'That train could not be found.');
  }

  return { id: String(train._id) };
}

async function approveTrain(id: string): Promise<TrainDto> {
  const train = await requireExistingTrain(id);

  if (effectiveTrainStatus(train) === 'APPROVED') {
    throw new HttpError(409, 'ALREADY_APPROVED', 'That train is already approved.');
  }

  const updated = await trainCollection.findOneAndUpdate(
    { _id: train._id },
    { $set: { status: 'APPROVED', updatedAt: new Date() } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'That train could not be found.');
  }

  return toDto(updated);
}

const trainService = {
  listPublicTrains,
  getPublicTrain,
  listAllTrains,
  listPendingTrains,
  createTrain,
  updateTrain,
  deleteTrain,
  approveTrain,
};

export default trainService;
