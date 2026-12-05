import { Router } from 'express';

import { authenticate } from '../auth/auth.middleware.ts';
import bookingController from './booking.controller.ts';

export const bookingRouter = Router();

// Creating and viewing bookings requires a signed-in account.
bookingRouter.post('/', authenticate, bookingController.createBooking);
bookingRouter.get('/:bookingId', authenticate, bookingController.getBooking);
