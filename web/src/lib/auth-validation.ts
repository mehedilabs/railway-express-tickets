export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateName(value: string) {
  const name = value.trim();

  if (!name) {
    return "Enter your full name.";
  }

  if (name.length < 2) {
    return "Name must be at least 2 characters.";
  }

  return null;
}

export function validateEmail(value: string) {
  const email = value.trim();

  if (!email) {
    return "Enter your email address.";
  }

  if (!EMAIL_PATTERN.test(email)) {
    return "Enter a valid email address.";
  }

  return null;
}

export function validateNewPassword(value: string) {
  if (!value) {
    return "Create a password.";
  }

  if (value.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  return null;
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
) {
  if (!confirmation) {
    return "Confirm your password.";
  }

  if (password !== confirmation) {
    return "Passwords do not match.";
  }

  return null;
}

export function validatePasswordPresence(value: string) {
  if (!value) {
    return "Enter your password.";
  }

  return null;
}
