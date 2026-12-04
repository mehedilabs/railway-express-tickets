export const USER_ROLES = ["PASSENGER", "OPERATOR", "ADMIN"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_OPTIONS: ReadonlyArray<{
  value: UserRole;
  label: string;
}> = [
  { value: "PASSENGER", label: "Passenger" },
  { value: "OPERATOR", label: "Operator" },
  { value: "ADMIN", label: "Administrator" },
];

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

export function normalizeUserRole(value: unknown): UserRole {
  return isUserRole(value) ? value : "PASSENGER";
}

export function getUserRoleLabel(role: UserRole) {
  return (
    USER_ROLE_OPTIONS.find((option) => option.value === role)?.label ??
    "Passenger"
  );
}
