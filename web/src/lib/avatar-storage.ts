import "server-only";

import type { AvatarMimeType } from "@/lib/avatar-rules";

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
const IMGBB_IMAGE_HOST = "i.ibb.co";
const UPLOAD_TIMEOUT_MS = 15_000;

export class AvatarStorageNotConfiguredError extends Error {
  constructor() {
    super("IMGBB_API_KEY is not configured");
    this.name = "AvatarStorageNotConfiguredError";
  }
}

export class AvatarStorageError extends Error {
  constructor() {
    super("Avatar storage request failed");
    this.name = "AvatarStorageError";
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

function readUploadedImageUrl(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== "object") {
    return null;
  }

  const url = (data as { url?: unknown }).url;
  if (typeof url !== "string") {
    return null;
  }

  try {
    const parsed = new URL(url);

    if (parsed.protocol !== "https:" || parsed.hostname !== IMGBB_IMAGE_HOST) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

export async function uploadAvatarToImgbb(
  bytes: Uint8Array,
  mimeType: AvatarMimeType,
) {
  const apiKey = process.env.IMGBB_API_KEY;

  if (!apiKey) {
    throw new AvatarStorageNotConfiguredError();
  }

  const formData = new FormData();
  formData.set("image", Buffer.from(bytes).toString("base64"));
  formData.set(
    "name",
    `avatar-${Date.now()}.${mimeType.replace("image/", "")}`,
  );

  let response: Response;

  try {
    response = await fetch(
      `${IMGBB_UPLOAD_URL}?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        body: formData,
        cache: "no-store",
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      },
    );
  } catch {
    throw new AvatarStorageError();
  }

  if (!response.ok) {
    throw new AvatarStorageError();
  }

  const payload: unknown = await response.json().catch(() => null);
  const imageUrl = readUploadedImageUrl(payload);

  if (!imageUrl) {
    throw new AvatarStorageError();
  }

  return imageUrl;
}
