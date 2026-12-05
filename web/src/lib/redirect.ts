/**
 * Validates a post-authentication return path so login and signup can only
 * redirect back to pages inside this app (never to another origin).
 */
export function sanitizeReturnPath(
  value: string | string[] | undefined,
): string | null {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) {
    return null;
  }

  // Same-site absolute paths only: "//host" and "/\host" would leave the site.
  if (
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.startsWith("/\\") ||
    raw.includes("\\") ||
    /[\u0000-\u001f]/.test(raw)
  ) {
    return null;
  }

  return raw;
}

/** Appends a `redirect` query parameter to an internal path. */
export function withRedirect(path: string, redirect: string | null): string {
  if (!redirect) {
    return path;
  }

  const separator = path.includes("?") ? "&" : "?";

  return `${path}${separator}redirect=${encodeURIComponent(redirect)}`;
}
