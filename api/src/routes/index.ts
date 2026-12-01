import { Router } from 'express';

import { availabilityRouter } from '../modules/availability/availability.route.ts';
import { trainRouter } from '../modules/train/train.route.ts';
import { paymentRouter } from '../modules/payment/payment.route.ts';

const router = Router();

router.use('/trains', trainRouter);
router.use('/payments', paymentRouter);
router.use('/availability', availabilityRouter);

export default router;