import type { UserRole } from "@/lib/roles";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  createdAt: string | null;
};
