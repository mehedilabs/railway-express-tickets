import "server-only";

import { MongoClient, type Db } from "mongodb";

function requireEnv(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

const globalForMongo = globalThis as typeof globalThis & {
  mongoClient?: MongoClient;
};

const mongoClient = globalForMongo.mongoClient ?? new MongoClient(
  requireEnv("MONGODB_URI"),
);

if (process.env.NODE_ENV !== "production") {
  globalForMongo.mongoClient = mongoClient;
}

const databaseName = requireEnv("MONGODB_DB_NAME");

export function getDb(): Db {
  return mongoClient.db(databaseName);
}
