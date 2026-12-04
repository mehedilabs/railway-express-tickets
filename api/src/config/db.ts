import { MongoClient } from 'mongodb';

import { env } from './env.ts';

const client = new MongoClient(env.mongoUri);

export const db = client.db(env.mongoDbName);

export async function connectToMongoDB() {
  await client.connect();
  console.log('You successfully connected to MongoDB!');
  return client;
}

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}

export { client };
