import { MIN_PASSWORD_LENGTH } from "@/lib/auth-validation";

type AuthErrorLike = {
  code?: string;
  message?: string;
} | null;

const errorMessages: Record<string, string> = {
  USER_ALREADY_EXISTS:
    "An account with this email already exists. Try signing in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "An account with this email already exists. Try signing in instead.",
  INVALID_EMAIL_OR_PASSWORD: "The email or password is incorrect.",
  INVALID_EMAIL: "Enter a valid email address.",
  INVALID_PASSWORD: "Enter a valid password.",
  PASSWORD_TOO_SHORT: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  PASSWORD_TOO_LONG: "Password is too long.",
  INVALID_NAME: "Enter your full name.",
};

export function getAuthErrorMessage(
  error: AuthErrorLike,
  fallback: string,
): string {
  if (!error) {
    return fallback;
  }

  if (error.code && errorMessages[error.code]) {
    return errorMessages[error.code];
  }

  return error.message?.trim() || fallback;
}
