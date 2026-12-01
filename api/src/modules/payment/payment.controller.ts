import type { Request, Response } from 'express';
import paymentService from './payment.service.ts';

const getAllPayments = async (_req: Request, res: Response)=>{
 const payments = await paymentService.loadAllPayments();
  res.send({data: payments});
};

const paymentController = {
  getAllPayments,
};

export default paymentController;