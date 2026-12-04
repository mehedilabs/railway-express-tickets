import type { UserRole } from '../users/user.model.ts';

export type AuthContext = {
  userId: string;
  role: UserRole;
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
