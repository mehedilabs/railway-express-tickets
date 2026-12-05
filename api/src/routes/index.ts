import { Router } from 'express';

import { availabilityRouter } from '../modules/availability/availability.route.ts';
import { bookingRouter } from '../modules/booking/booking.route.ts';
import { trainRouter } from '../modules/train/train.route.ts';
import { paymentRouter } from '../modules/payment/payment.route.ts';
import { userRouter } from '../modules/users/user.route.ts';

const router = Router();

router.use('/trains', trainRouter);
router.use('/bookings', bookingRouter);
router.use('/payments', paymentRouter);
router.use('/availability', availabilityRouter);
router.use('/admin/users', userRouter);

export default router;