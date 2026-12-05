import { HttpError } from './problem.ts';

export function validationError(message: string): HttpError {
  return new HttpError(400, 'VALIDATION_FAILED', message);
}

export function requireRecord(
  value: unknown,
  message: string,
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw validationError(message);
  }

  return value as Record<string, unknown>;
}

export function readText(
  record: Record<string, unknown>,
  field: string,
  label: string,
  maxLength: number,
): string {
  const value = record[field];

  if (typeof value !== 'string' || !value.trim()) {
    throw validationError(`${label} is required.`);
  }

  const trimmed = value.trim();

  if (trimmed.length > maxLength) {
    throw validationError(`${label} must be ${maxLength} characters or fewer.`);
  }

  return trimmed;
}

export function readPositiveInteger(
  record: Record<string, unknown>,
  field: string,
  label: string,
  max: number,
): number {
  const value = record[field];

  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > max
  ) {
    throw validationError(
      `${label} must be a whole number between 1 and ${max}.`,
    );
  }

  return value;
}
