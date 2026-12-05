import { type Request, type Response } from 'express';

import { HttpError, sendProblem } from '../../lib/problem.ts';
import type { UserRole } from '../users/user.model.ts';
import trainService from './train.service.ts';

function requireActor(req: Request): { actorId: string; role: UserRole } {
  if (!req.auth) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  }

  return { actorId: req.auth.userId, role: req.auth.role };
}

function readTrainId(req: Request): string {
  const trainId = req.params.trainId;

  return typeof trainId === 'string' && trainId ? trainId : '';
}

const listPublicTrains = async (_req: Request, res: Response) => {
  const trains = await trainService.listPublicTrains();

  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: trains });
};

const getPublicTrain = async (req: Request, res: Response) => {
  const train = await trainService.getPublicTrain(readTrainId(req));

  if (!train) {
    sendProblem(res, 404, 'RESOURCE_NOT_FOUND', 'That train could not be found.');
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: train });
};

const listAllTrains = async (_req: Request, res: Response) => {
  const trains = await trainService.listAllTrains();

  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: trains });
};

const listPendingTrains = async (_req: Request, res: Response) => {
  const trains = await trainService.listPendingTrains();

  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: trains });
};

const createTrain = async (req: Request, res: Response) => {
  const { actorId } = requireActor(req);
  const train = await trainService.createTrain(actorId, req.body);

  res.status(201).json({ data: train });
};

const updateTrain = async (req: Request, res: Response) => {
  const { actorId, role } = requireActor(req);
  const train = await trainService.updateTrain(
    actorId,
    role,
    readTrainId(req),
    req.body,
  );

  res.json({ data: train });
};

const deleteTrain = async (req: Request, res: Response) => {
  const { actorId, role } = requireActor(req);
  const result = await trainService.deleteTrain(actorId, role, readTrainId(req));

  res.json({ data: result });
};

const approveTrain = async (req: Request, res: Response) => {
  const train = await trainService.approveTrain(readTrainId(req));

  res.json({ data: train });
};

const trainController = {
  listPublicTrains,
  getPublicTrain,
  listAllTrains,
  listPendingTrains,
  createTrain,
  updateTrain,
  deleteTrain,
  approveTrain,
};

export default trainController;
