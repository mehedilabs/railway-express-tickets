import { Router } from 'express';

import { authenticate, requireRole } from '../auth/auth.middleware.ts';
import userController from './user.controller.ts';

export const userRouter = Router();

userRouter.use(authenticate, requireRole('ADMIN'));

userRouter.get('/', userController.listUsers);
userRouter.patch('/:userId', userController.updateUserRole);
