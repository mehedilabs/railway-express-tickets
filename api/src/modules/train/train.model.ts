import { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export interface Train {
  _id?: ObjectId;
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

  createdAt: Date;
  updatedAt: Date;
}

export const trainCollection = db.collection<Train>('trains');