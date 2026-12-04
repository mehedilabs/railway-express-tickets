import { ObjectId, type Document, type Filter } from 'mongodb';

import { client } from '../../config/db.ts';
import { HttpError } from '../../lib/problem.ts';
import {
  guardCollection,
  normalizeUserRole,
  userCollection,
  type AdminUser,
  type UserDocument,
  type UserRole,
} from './user.model.ts';

const MAX_USERS = 200;
const MAX_QUERY_LENGTH = 100;
const USER_ID_PATTERN = /^[a-f0-9]{24}$/i;

const projection = {
  name: 1,
  email: 1,
  image: 1,
  role: 1,
  createdAt: 1,
} as const;

export type AdminUserList = {
  users: AdminUser[];
  truncated: boolean;
};

function getUserId(value: unknown): string | null {
  if (value instanceof ObjectId) {
    return value.toHexString();
  }

  if (typeof value === 'string' && USER_ID_PATTERN.test(value)) {
    return value.toLowerCase();
  }

  return null;
}

function toIsoDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) {
      return date.toISOString();
    }
  }

  return null;
}

function toAdminUser(document: UserDocument): AdminUser | null {
  const id = getUserId(document._id);

  if (!id) {
    return null;
  }

  const name =
    typeof document.name === 'string' && document.name.trim()
      ? document.name.trim()
      : 'Unnamed user';

  return {
    id,
    name,
    email: typeof document.email === 'string' ? document.email : '',
    image:
      typeof document.image === 'string' && document.image
        ? document.image
        : null,
    role: normalizeUserRole(document.role),
    createdAt: toIsoDate(document.createdAt),
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeQuery(value: unknown) {
  return typeof value === 'string'
    ? value.trim().slice(0, MAX_QUERY_LENGTH)
    : '';
}

export function isValidUserId(value: string): boolean {
  return USER_ID_PATTERN.test(value);
}

async function listUsers(rawQuery: unknown): Promise<AdminUserList> {
  const query = normalizeQuery(rawQuery);
  const filter: Filter<Document> = query
    ? {
        $or: [
          { name: { $regex: escapeRegExp(query), $options: 'i' } },
          { email: { $regex: escapeRegExp(query), $options: 'i' } },
        ],
      }
    : {};

  const documents = await userCollection
    .find(filter, { projection })
    .sort({ createdAt: -1, _id: -1 })
    .limit(MAX_USERS + 1)
    .toArray();

  const truncated = documents.length > MAX_USERS;
  const users = documents
    .slice(0, MAX_USERS)
    .map((document) => toAdminUser(document as UserDocument))
    .filter((user): user is AdminUser => user !== null);

  return { users, truncated };
}

async function updateUserRole(
  actorId: string,
  targetId: string,
  role: UserRole,
): Promise<AdminUser> {
  if (!isValidUserId(targetId)) {
    throw new HttpError(400, 'VALIDATION_FAILED', 'That user ID is not valid.');
  }

  if (targetId.toLowerCase() === actorId.toLowerCase()) {
    throw new HttpError(
      403,
      'SELF_ROLE_CHANGE_FORBIDDEN',
      'You cannot change your own role.',
    );
  }

  if (!isValidUserId(actorId)) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  }

  const objectId = new ObjectId(targetId);
  const actorObjectId = new ObjectId(actorId);
  const session = client.startSession();

  try {
    return await session.withTransaction(
      async () => {
        const now = new Date();

        // Writing the guard document serialises concurrent role changes. A
        // second transaction blocks or retries until this one commits, so its
        // administrator count observes the committed role change.
        await guardCollection.updateOne(
          { _id: 'adminRole' },
          { $set: { updatedAt: now } },
          { upsert: true, session },
        );

        // Re-check the actor against the database. A JWT can outlive a role
        // change, so trusting its claim alone would let a demoted account keep
        // administrator access until the token expires.
        const actor = await userCollection.findOne(
          { _id: actorObjectId },
          { projection: { role: 1 }, session },
        );

        if (normalizeUserRole(actor?.role) !== 'ADMIN') {
          throw new HttpError(
            403,
            'FORBIDDEN',
            'You do not have permission to do that.',
          );
        }

        const target = await userCollection.findOne(
          { _id: objectId },
          { projection, session },
        );

        if (!target) {
          throw new HttpError(
            404,
            'RESOURCE_NOT_FOUND',
            'That user could not be found.',
          );
        }

        const existingUser = toAdminUser(target);

        if (!existingUser) {
          throw new HttpError(
            404,
            'RESOURCE_NOT_FOUND',
            'That user could not be found.',
          );
        }

        if (existingUser.role === role) {
          return existingUser;
        }

        if (existingUser.role === 'ADMIN' && role !== 'ADMIN') {
          const adminCount = await userCollection.countDocuments(
            { role: 'ADMIN' },
            { session },
          );

          if (adminCount <= 1) {
            throw new HttpError(
              409,
              'LAST_ADMIN_REQUIRED',
              'At least one administrator account must remain.',
            );
          }
        }

        const updated = await userCollection.findOneAndUpdate(
          { _id: objectId },
          { $set: { role, updatedAt: now } },
          { projection, returnDocument: 'after', session },
        );

        const updatedUser = updated ? toAdminUser(updated) : null;

        if (!updatedUser) {
          throw new HttpError(
            404,
            'RESOURCE_NOT_FOUND',
            'That user could not be found.',
          );
        }

        return updatedUser;
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
      },
    );
  } finally {
    await session.endSession();
  }
}

const userService = {
  listUsers,
  updateUserRole,
};

export default userService;
