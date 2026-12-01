import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export type PaymentStatus =
  | 'INITIATED'
  | 'PENDING'
  | 'VALIDATED'
  | 'CAPTURED'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface Payment {
  _id?: ObjectId;

  paymentId: string;
  bookingId: string;

  provider: 'SSLCOMMERZ';
  mode: 'SANDBOX';

  tranId: string;

  amountMinor: number;
  currency: 'BDT';

  status: PaymentStatus;

  gatewayPageUrl: string | null;

  createdAt: Date;
  validatedAt?: Date;
  capturedAt?: Date;
}

export const paymentCollection = db.collection<Payment>('payments');

