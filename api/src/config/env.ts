import dotenv from 'dotenv';

dotenv.config();

function readOptional(name: string): string | undefined {
  const value = process.env[name];

  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readRequired(name: string): string {
  const value = readOptional(name);

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function readUrl(name: string, fallback: string): string {
  const value = readOptional(name) ?? fallback;

  try {
    new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute URL.`);
  }

  return value;
}

function readPort(name: string, fallback: number): number {
  const raw = readOptional(name);

  if (!raw) {
    return fallback;
  }

  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535.`);
  }

  return port;
}

function buildMongoUri(): string {
  const explicit = readOptional('MONGODB_URI');

  if (explicit) {
    return explicit;
  }

  const user = readRequired('DB_USER');
  const password = readRequired('DB_PASS');

  return `mongodb+srv://${encodeURIComponent(user)}:${encodeURIComponent(
    password,
  )}@cluster0.hpkuazb.mongodb.net/`;
}

const betterAuthUrl = readUrl('BETTER_AUTH_URL', 'http://localhost:3000');

export const env = {
  port: readPort('PORT', 5000),
  webOrigin: readUrl('WEB_ORIGIN', 'http://localhost:3000'),
  mongoUri: buildMongoUri(),
  mongoDbName: readOptional('MONGODB_DB_NAME') ?? 'railway-DB',
  betterAuth: {
    jwksUrl: readUrl(
      'BETTER_AUTH_JWKS_URL',
      `${betterAuthUrl}/api/auth/jwks`,
    ),
    issuer: readUrl('BETTER_AUTH_ISSUER', betterAuthUrl),
    audience: readUrl('BETTER_AUTH_AUDIENCE', betterAuthUrl),
  },
} as const;
