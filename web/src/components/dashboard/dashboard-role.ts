export function getRoleLabel(role?: string | null) {
  switch (role) {
    case "OPERATOR":
      return "Operator";
    case "ADMIN":
      return "Administrator";
    default:
      return "Passenger";
  }
}

export function getRolePortalLabel(role?: string | null) {
  switch (role) {
    case "OPERATOR":
      return "Operator portal";
    case "ADMIN":
      return "Admin portal";
    default:
      return "Passenger portal";
  }
}

export function getRoleBadgeLabel(role?: string | null) {
  switch (role) {
    case "OPERATOR":
      return "OPERATOR";
    case "ADMIN":
      return "ADMIN";
    default:
      return "PASSENGER";
  }
}
