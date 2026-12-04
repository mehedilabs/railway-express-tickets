import app from './app.ts';
import { connectToMongoDB } from './config/db.ts';
import { env } from './config/env.ts';

async function start() {
  await connectToMongoDB();

  app.listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port}`);
  });
}

start().catch((error: unknown) => {
  console.error(
    '[api] Failed to start',
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
