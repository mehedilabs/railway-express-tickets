export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const MAX_AVATAR_MEGABYTES = MAX_AVATAR_BYTES / (1024 * 1024);

export const AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];

export const AVATAR_ACCEPT = AVATAR_MIME_TYPES.join(",");

export function isAvatarMimeType(value: string): value is AvatarMimeType {
  return (AVATAR_MIME_TYPES as readonly string[]).includes(value);
}

export type AvatarFileValidation =
  | { valid: true; mimeType: AvatarMimeType }
  | { valid: false; error: string };

export function validateAvatarFile(file: {
  size: number;
  type: string;
}): AvatarFileValidation {
  if (file.size === 0) {
    return { valid: false, error: "The selected image is empty." };
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return {
      valid: false,
      error: `Choose an image smaller than ${MAX_AVATAR_MEGABYTES} MB.`,
    };
  }

  if (!isAvatarMimeType(file.type)) {
    return { valid: false, error: "Choose a JPEG, PNG, or WebP image." };
  }

  return { valid: true, mimeType: file.type };
}
