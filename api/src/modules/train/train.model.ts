import { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export const TRAIN_STATUSES = ['PENDING', 'APPROVED'] as const;

export type TrainStatus = (typeof TRAIN_STATUSES)[number];

export function isTrainStatus(value: unknown): value is TrainStatus {
  return (
    typeof value === 'string' &&
    (TRAIN_STATUSES as readonly string[]).includes(value)
  );
}

export interface Train {
  // Demo documents carry string ids while driver-generated ids are ObjectIds,
  // so both forms must be accepted.
  _id?: ObjectId | string;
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
  confirmedCount: number;

  // Absent on legacy documents; those are treated as approved.
  status?: TrainStatus;
  ownerId?: ObjectId;

  createdAt: Date;
  updatedAt: Date;
}

export type TrainDto = {
  id: string;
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
  confirmedCount: number;
  status: TrainStatus;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
};

export const trainCollection = db.collection<Train>('trains');

// Legacy documents have no status field and must stay publicly visible.
export function effectiveTrainStatus(train: Train): TrainStatus {
  return train.status ?? 'APPROVED';
}

export function toTrainDto(train: Train): TrainDto | null {
  if (train._id === undefined) {
    return null;
  }

  return {
    id: String(train._id),
    name: train.name,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    timezone: train.timezone,
    fare: {
      amountMinor: train.fare.amountMinor,
      currency: train.fare.currency,
    },
    capacity: train.capacity,
    confirmedCount: train.confirmedCount,
    status: effectiveTrainStatus(train),
    ownerId: train.ownerId ? String(train.ownerId) : null,
    createdAt: train.createdAt.toISOString(),
    updatedAt: train.updatedAt.toISOString(),
  };
}
