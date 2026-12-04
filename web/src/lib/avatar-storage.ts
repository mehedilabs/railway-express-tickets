import "server-only";

import type { AvatarMimeType } from "@/lib/avatar-rules";

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
const UPLOAD_TIMEOUT_MS = 15_000;
const MAX_DIAGNOSTIC_LENGTH = 200;

export type AvatarStorageFailureReason =
  | "timeout"
  | "network"
  | "provider_rejected"
  | "invalid_response";

export class AvatarStorageNotConfiguredError extends Error {
  constructor() {
    super("IMGBB_API_KEY is not configured");
    this.name = "AvatarStorageNotConfiguredError";
  }
}

export class AvatarStorageError extends Error {
  readonly reason: AvatarStorageFailureReason;
  readonly upstreamStatus?: number;
  readonly providerCode?: number | string;
  readonly providerMessage?: string;

  constructor(
    message: string,
    options: {
      reason: AvatarStorageFailureReason;
      upstreamStatus?: number;
      providerCode?: number | string;
      providerMessage?: string;
    },
  ) {
    super(message);
    this.name = "AvatarStorageError";
    this.reason = options.reason;
    this.upstreamStatus = options.upstreamStatus;
    this.providerCode = options.providerCode;
    this.providerMessage = options.providerMessage;
  }
}

function hasAscii(bytes: Uint8Array, offset: number, value: string) {
  return [...value].every(
    (character, index) => bytes[offset + index] === character.charCodeAt(0),
  );
}

function hasPngSignature(bytes: Uint8Array) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

  return signature.every((byte, index) => bytes[index] === byte);
}

export function matchesAvatarSignature(
  bytes: Uint8Array,
  mimeType: AvatarMimeType,
) {
  switch (mimeType) {
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return hasPngSignature(bytes);
    case "image/webp":
      return hasAscii(bytes, 0, "RIFF") && hasAscii(bytes, 8, "WEBP");
  }
}

function sanitizeDiagnosticText(value: unknown, secret?: string): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  let cleaned = value.replace(/\s+/g, " ").trim();

  if (!cleaned) {
    return undefined;
  }

  if (secret) {
    cleaned = cleaned
      .split(secret)
      .join("[REDACTED]")
      .split(encodeURIComponent(secret))
      .join("[REDACTED]");
  }

  return cleaned.length > MAX_DIAGNOSTIC_LENGTH
    ? `${cleaned.slice(0, MAX_DIAGNOSTIC_LENGTH)}...`
    : cleaned;
}

function parseJsonSafely(text: string): unknown {
  if (!text.trim()) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function isAllowedImgbbImageUrl(parsed: URL) {
  return (
    parsed.protocol === "https:" &&
    (parsed.hostname === "i.ibb.co" || /^i\d+\.ibb\.co$/i.test(parsed.hostname))
  );
}

function readUploadedImageUrl(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as { success?: unknown; data?: unknown };
  if (record.success === false) {
    return null;
  }

  const data = record.data;
  if (!data || typeof data !== "object") {
    return null;
  }

  const dataRecord = data as {
    url?: unknown;
    display_url?: unknown;
    image?: unknown;
  };
  const nestedImageUrl =
    dataRecord.image && typeof dataRecord.image === "object"
      ? (dataRecord.image as { url?: unknown }).url
      : undefined;

  const candidates = [dataRecord.url, dataRecord.display_url, nestedImageUrl];

  for (const candidate of candidates) {
    if (typeof candidate !== "string") {
      continue;
    }

    try {
      const parsed = new URL(candidate);
      if (isAllowedImgbbImageUrl(parsed)) {
        return parsed.toString();
      }
    } catch {
      continue;
    }
  }

  return null;
}

function extractImgbbErrorDetails(
  payload: unknown,
  fallbackStatusText: string,
  secret: string,
): {
  providerCode?: number | string;
  providerMessage?: string;
} {
  if (!payload || typeof payload !== "object") {
    return {
      providerMessage: sanitizeDiagnosticText(fallbackStatusText, secret),
    };
  }

  const record = payload as {
    error?: unknown;
    status_txt?: unknown;
    status_code?: unknown;
    status?: unknown;
  };

  let providerCode: number | string | undefined;
  let rawMessage: unknown;

  if (record.error && typeof record.error === "object") {
    const errObj = record.error as { code?: unknown; message?: unknown };
    if (typeof errObj.code === "number" || typeof errObj.code === "string") {
      providerCode = errObj.code;
    }
    rawMessage = errObj.message;
  } else if (typeof record.error === "string") {
    rawMessage = record.error;
  }

  if (
    providerCode === undefined &&
    (typeof record.status_code === "number" || typeof record.status_code === "string")
  ) {
    providerCode = record.status_code;
  }

  const providerMessage =
    sanitizeDiagnosticText(rawMessage, secret) ??
    sanitizeDiagnosticText(record.status_txt, secret) ??
    sanitizeDiagnosticText(fallbackStatusText, secret);

  return { providerCode, providerMessage };
}

function isTimeoutError(error: unknown) {
  if (!error || typeof error !== "object") {
    return false;
  }

  const name = (error as { name?: unknown }).name;
  return name === "TimeoutError" || name === "AbortError";
}

export async function uploadAvatarToImgbb(
  bytes: Uint8Array,
  mimeType: AvatarMimeType,
) {
  const apiKey = process.env.IMGBB_API_KEY?.trim();

  if (!apiKey) {
    console.error("[avatar-storage] IMGBB_API_KEY is not configured");
    throw new AvatarStorageNotConfiguredError();
  }

  const formData = new FormData();
  formData.set("key", apiKey);
  formData.set("image", Buffer.from(bytes).toString("base64"));
  formData.set(
    "name",
    `avatar-${Date.now()}.${mimeType.replace("image/", "")}`,
  );

  let response: Response;

  try {
    response = await fetch(IMGBB_UPLOAD_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
      },
      body: formData,
      cache: "no-store",
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    });
  } catch (error) {
    const reason: AvatarStorageFailureReason = isTimeoutError(error)
      ? "timeout"
      : "network";
    const errorName =
      error && typeof error === "object" && "name" in error
        ? sanitizeDiagnosticText(String((error as { name: unknown }).name), apiKey)
        : undefined;
    const errorMessage =
      error instanceof Error
        ? sanitizeDiagnosticText(error.message, apiKey)
        : undefined;

    console.error("[avatar-storage] ImgBB request failed", {
      reason,
      endpoint: IMGBB_UPLOAD_URL,
      errorName,
      errorMessage,
    });

    throw new AvatarStorageError("ImgBB request failed", { reason });
  }

  const responseText = await response.text().catch(() => "");
  const payload = parseJsonSafely(responseText);

  if (!response.ok) {
    const details = extractImgbbErrorDetails(
      payload,
      response.statusText,
      apiKey,
    );

    console.error("[avatar-storage] ImgBB upload rejected", {
      reason: "provider_rejected",
      endpoint: IMGBB_UPLOAD_URL,
      upstreamStatus: response.status,
      providerCode: details.providerCode,
      providerMessage: details.providerMessage,
      isJson: payload !== null,
    });

    throw new AvatarStorageError("ImgBB rejected the upload request", {
      reason: "provider_rejected",
      upstreamStatus: response.status,
      providerCode: details.providerCode,
      providerMessage: details.providerMessage,
    });
  }

  const imageUrl = readUploadedImageUrl(payload);

  if (!imageUrl) {
    const hasProviderError =
      Boolean(payload && typeof payload === "object" && (payload as { success?: unknown; error?: unknown }).success === false) ||
      Boolean(payload && typeof payload === "object" && (payload as { error?: unknown }).error !== undefined);
    const details = extractImgbbErrorDetails(
      payload,
      response.statusText,
      apiKey,
    );
    const reason: AvatarStorageFailureReason = hasProviderError
      ? "provider_rejected"
      : "invalid_response";

    console.error("[avatar-storage] ImgBB response did not yield a valid image URL", {
      reason,
      endpoint: IMGBB_UPLOAD_URL,
      upstreamStatus: response.status,
      providerCode: details.providerCode,
      providerMessage: details.providerMessage,
      isJson: payload !== null,
    });

    throw new AvatarStorageError("ImgBB returned an invalid upload response", {
      reason,
      upstreamStatus: response.status,
      providerCode: details.providerCode,
      providerMessage: details.providerMessage,
    });
  }

  return imageUrl;
}
