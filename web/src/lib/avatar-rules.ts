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
