import "server-only";

import { headers } from "next/headers";

import { getApiBaseUrl } from "@/lib/api-base";
import { auth } from "@/lib/auth";
import { isBooking, isTrain, type Booking, type Train } from "@/lib/train-types";

function readDetail(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const detail = (payload as { detail?: unknown }).detail;

    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
  }

  return fallback;
}

/** Carries the HTTP status so callers can react to specific failures. */
export class ApiRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

function readData(payload: unknown): unknown {
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as { data: unknown }).data;
  }

  return undefined;
}

async function readResponse(
  response: Response,
  fallback: string,
): Promise<unknown> {
  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiRequestError(response.status, readDetail(payload, fallback));
  }

  return payload;
}

async function getServerToken(): Promise<string> {
  const result = await auth.api.getToken({ headers: await headers() });
  const token = result?.token;

  if (typeof token !== "string" || !token) {
    throw new Error("Your session has ended. Please sign in again.");
  }

  return token;
}

async function fetchWithToken(path: string): Promise<unknown> {
  const token = await getServerToken();

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  return readResponse(response, "We couldn't load that right now. Please try again.");
}

function readTrainList(payload: unknown): Train[] {
  const data = readData(payload);

  if (!Array.isArray(data)) {
    throw new Error("The server returned an unexpected response.");
  }

  return data.filter(isTrain);
}

/** Approved trains only; safe to call without a session. */
export async function fetchPublicTrains(): Promise<Train[]> {
  const response = await fetch(`${getApiBaseUrl()}/api/v1/trains`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  return readTrainList(
    await readResponse(response, "We couldn't load trains right now. Please try again."),
  );
}

/** Returns null when the train does not exist or is not approved. */
export async function fetchPublicTrain(trainId: string): Promise<Train | null> {
  const response = await fetch(
    `${getApiBaseUrl()}/api/v1/trains/${encodeURIComponent(trainId)}`,
    {
      headers: { Accept: "application/json" },
      cache: "no-store",
    },
  );

  if (response.status === 404) {
    return null;
  }

  const data = readData(
    await readResponse(response, "We couldn't load that train right now."),
  );

  return isTrain(data) ? data : null;
}

/** Every train with its approval status; operators and administrators only. */
export async function fetchManageableTrains(): Promise<Train[]> {
  return readTrainList(await fetchWithToken("/api/v1/trains/manage"));
}

/** Trains waiting for approval; administrators only. */
export async function fetchPendingTrains(): Promise<Train[]> {
  return readTrainList(await fetchWithToken("/api/v1/trains/pending"));
}

/** A booking owned by the signed-in user (administrators may view any). */
export async function fetchBooking(bookingId: string): Promise<Booking | null> {
  try {
    const data = readData(
      await fetchWithToken(
        `/api/v1/bookings/${encodeURIComponent(bookingId)}`,
      ),
    );

    return isBooking(data) ? data : null;
  } catch (error) {
    // Missing or foreign bookings surface as 404/403 problem responses.
    if (
      error instanceof ApiRequestError &&
      (error.status === 404 || error.status === 403)
    ) {
      return null;
    }

    throw error;
  }
}
