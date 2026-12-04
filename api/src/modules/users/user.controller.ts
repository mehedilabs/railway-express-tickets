import type { Request, Response } from 'express';

import { HttpError } from '../../lib/problem.ts';
import { isUserRole } from './user.model.ts';
import userService from './user.service.ts';

const listUsers = async (req: Request, res: Response) => {
  const result = await userService.listUsers(req.query.query);

  res.setHeader('Cache-Control', 'no-store');
  res.json(result);
};

const updateUserRole = async (req: Request, res: Response) => {
  if (!req.auth) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  }

  const role = (req.body as { role?: unknown } | undefined)?.role;

  if (!isUserRole(role)) {
    throw new HttpError(400, 'VALIDATION_FAILED', 'Choose a valid role.');
  }

  const targetId =
    typeof req.params.userId === 'string' ? req.params.userId : '';

  const user = await userService.updateUserRole(
    req.auth.userId,
    targetId,
    role,
  );

  res.setHeader('Cache-Control', 'no-store');
  res.json({ user });
};

const userController = {
  listUsers,
  updateUserRole,
};

export default userController;
