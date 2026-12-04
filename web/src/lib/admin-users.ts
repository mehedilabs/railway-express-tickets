import "server-only";

import { ObjectId, type Document, type Filter } from "mongodb";

import type { AdminUser } from "@/lib/admin-types";
import { getDb } from "@/lib/mongodb";
import {
  normalizeUserRole,
  type UserRole,
} from "@/lib/roles";

const USER_COLLECTION = "user";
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

type UserDocument = {
  _id?: unknown;
  name?: unknown;
  email?: unknown;
  image?: unknown;
  role?: unknown;
  createdAt?: unknown;
};

export type AdminUserList = {
  users: AdminUser[];
  truncated: boolean;
};

export type UpdateUserRoleResult =
  | { ok: true; user: AdminUser }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string };

function getUserId(value: unknown): string | null {
  if (value instanceof ObjectId) {
    return value.toHexString();
  }

  if (typeof value === "string" && USER_ID_PATTERN.test(value)) {
    return value.toLowerCase();
  }

  return null;
}

function toIsoDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }

  if (typeof value === "string" || typeof value === "number") {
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
    typeof document.name === "string" && document.name.trim()
      ? document.name.trim()
      : "Unnamed user";

  return {
    id,
    name,
    email: typeof document.email === "string" ? document.email : "",
    image:
      typeof document.image === "string" && document.image
        ? document.image
        : null,
    role: normalizeUserRole(document.role),
    createdAt: toIsoDate(document.createdAt),
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeQuery(value: string) {
  return value.trim().slice(0, MAX_QUERY_LENGTH);
}

export function isValidUserId(value: string) {
  return USER_ID_PATTERN.test(value);
}

export async function listAdminUsers(
  rawQuery: string,
): Promise<AdminUserList> {
  const query = normalizeQuery(rawQuery);
  const filter: Filter<Document> = query
    ? {
        $or: [
          { name: { $regex: escapeRegExp(query), $options: "i" } },
          { email: { $regex: escapeRegExp(query), $options: "i" } },
        ],
      }
    : {};

  const documents = await getDb()
    .collection(USER_COLLECTION)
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

export async function updateUserRole(
  actorId: string,
  targetId: string,
  role: UserRole,
): Promise<UpdateUserRoleResult> {
  if (!isValidUserId(targetId)) {
    return { ok: false, status: 400, error: "That user ID is not valid." };
  }

  if (targetId.toLowerCase() === actorId.toLowerCase()) {
    return {
      ok: false,
      status: 403,
      error: "You cannot change your own role.",
    };
  }

  const users = getDb().collection(USER_COLLECTION);
  const objectId = new ObjectId(targetId);
  const target = await users.findOne(
    { _id: objectId },
    { projection },
  );

  if (!target) {
    return {
      ok: false,
      status: 404,
      error: "That user could not be found.",
    };
  }

  const existingUser = toAdminUser(target as UserDocument);

  if (!existingUser) {
    return {
      ok: false,
      status: 404,
      error: "That user could not be found.",
    };
  }

  if (existingUser.role === role) {
    return { ok: true, user: existingUser };
  }

  if (existingUser.role === "ADMIN" && role !== "ADMIN") {
    const adminCount = await users.countDocuments({ role: "ADMIN" });

    if (adminCount <= 1) {
      return {
        ok: false,
        status: 409,
        error: "At least one administrator account must remain.",
      };
    }
  }

  const updated = await users.findOneAndUpdate(
    { _id: objectId },
    { $set: { role, updatedAt: new Date() } },
    { projection, returnDocument: "after" },
  );

  const updatedUser = updated
    ? toAdminUser(updated as UserDocument)
    : null;

  if (!updatedUser) {
    return {
      ok: false,
      status: 404,
      error: "That user could not be found.",
    };
  }

  return { ok: true, user: updatedUser };
}
