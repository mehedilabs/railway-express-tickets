import { type Request, type Response } from 'express';
import { Router } from 'express';

export const availabilityRouter = Router();

availabilityRouter.get('/', (req: Request, res: Response) => {
  res.send('Server is Available and coming by rail road');
});

