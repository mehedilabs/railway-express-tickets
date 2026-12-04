import type { ObjectId } from 'mongodb';

import { db } from '../../config/db.ts';

export const USER_ROLES = ['PASSENGER', 'OPERATOR', 'ADMIN'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === 'string' &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

export function normalizeUserRole(value: unknown): UserRole {
  return isUserRole(value) ? value : 'PASSENGER';
}

export type UserDocument = {
  _id: ObjectId;
  name?: unknown;
  email?: unknown;
  image?: unknown;
  role?: unknown;
  createdAt?: unknown;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  createdAt: string | null;
};

export type GuardDocument = {
  _id: string;
  updatedAt: Date;
};

export const userCollection = db.collection<UserDocument>('user');

export const guardCollection = db.collection<GuardDocument>('systemGuards');
