import { Router } from 'express';

import { authenticate, requireRole } from '../auth/auth.middleware.ts';
import trainController from './train.controller.ts';

export const trainRouter = Router();

// Public: only trains that are approved (legacy documents included).
trainRouter.get('/', trainController.listPublicTrains);

// Management views. Static paths must be registered before ":trainId".
trainRouter.get(
  '/manage',
  authenticate,
  requireRole('OPERATOR', 'ADMIN'),
  trainController.listAllTrains,
);
trainRouter.get(
  '/pending',
  authenticate,
  requireRole('ADMIN'),
  trainController.listPendingTrains,
);

trainRouter.get('/:trainId', trainController.getPublicTrain);

trainRouter.post(
  '/',
  authenticate,
  requireRole('OPERATOR', 'ADMIN'),
  trainController.createTrain,
);
trainRouter.patch(
  '/:trainId',
  authenticate,
  requireRole('OPERATOR', 'ADMIN'),
  trainController.updateTrain,
);
trainRouter.delete(
  '/:trainId',
  authenticate,
  requireRole('OPERATOR', 'ADMIN'),
  trainController.deleteTrain,
);

// Approval is restricted to administrators.
trainRouter.post(
  '/:trainId/approve',
  authenticate,
  requireRole('ADMIN'),
  trainController.approveTrain,
);
