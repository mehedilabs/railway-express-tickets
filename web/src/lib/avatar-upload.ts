import "server-only";

import { validateAvatarFile } from "@/lib/avatar-rules";
import {
  AvatarStorageError,
  AvatarStorageNotConfiguredError,
  matchesAvatarSignature,
  uploadAvatarToImgbb,
} from "@/lib/avatar-storage";

export type AvatarUploadResult =
  | { ok: true; image: string }
  | { ok: false; status: number; error: string };

export async function uploadAvatarFromRequest(
  request: Request,
): Promise<AvatarUploadResult> {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Send the image as multipart form data.",
    };
  }

  const file = formData.get("file");

  if (!(file instanceof File)) {
    return { ok: false, status: 400, error: "Choose an image to upload." };
  }

  const validation = validateAvatarFile(file);

  if (!validation.valid) {
    return { ok: false, status: 400, error: validation.error };
  }

  let bytes: Uint8Array;

  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return {
      ok: false,
      status: 400,
      error: "The selected file could not be read.",
    };
  }

  if (!matchesAvatarSignature(bytes, validation.mimeType)) {
    return {
      ok: false,
      status: 400,
      error: "The selected file is not a valid image.",
    };
  }

  try {
    const image = await uploadAvatarToImgbb(bytes, validation.mimeType);
    return { ok: true, image };
  } catch (error) {
    if (error instanceof AvatarStorageNotConfiguredError) {
      return {
        ok: false,
        status: 503,
        error: "Avatar uploads are not configured yet.",
      };
    }

    if (error instanceof AvatarStorageError) {
      if (error.reason === "timeout") {
        return {
          ok: false,
          status: 504,
          error: "Photo upload timed out. Please try again.",
        };
      }

      if (error.reason === "network") {
        return {
          ok: false,
          status: 502,
          error: "We couldn't reach the photo upload service. Please try again.",
        };
      }

      if (error.reason === "provider_rejected") {
        return {
          ok: false,
          status: 502,
          error: "The photo upload service rejected the upload. Please try again later.",
        };
      }

      return {
        ok: false,
        status: 502,
        error: "We couldn't upload your photo. Please try again.",
      };
    }

    return {
      ok: false,
      status: 500,
      error: "We couldn't update your avatar. Please try again.",
    };
  }
}
