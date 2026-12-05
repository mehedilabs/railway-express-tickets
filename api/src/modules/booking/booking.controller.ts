import { type Request, type Response } from 'express';

import { HttpError } from '../../lib/problem.ts';
import type { UserRole } from '../users/user.model.ts';
import bookingService from './booking.service.ts';

function requireActor(req: Request): { actorId: string; role: UserRole } {
  if (!req.auth) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  }

  return { actorId: req.auth.userId, role: req.auth.role };
}

function readBookingId(req: Request): string {
  const bookingId = req.params.bookingId;

  return typeof bookingId === 'string' && bookingId ? bookingId : '';
}

const createBooking = async (req: Request, res: Response) => {
  const { actorId } = requireActor(req);
  const booking = await bookingService.createBooking(actorId, req.body);

  res.status(201).json({ data: booking });
};

const getBooking = async (req: Request, res: Response) => {
  const { actorId, role } = requireActor(req);
  const booking = await bookingService.getBooking(
    actorId,
    role,
    readBookingId(req),
  );

  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: booking });
};

const bookingController = {
  createBooking,
  getBooking,
};

export default bookingController;
