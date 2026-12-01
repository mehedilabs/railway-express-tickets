import { type Request, type Response } from 'express';
import trainService from './train.service.ts';

 const getAllTrains =async (req: Request, res: Response) => {
 
 const trains = await trainService.loadAllTrains();
 
  res.send({data: trains});
} 

const trainController = {
  getAllTrains,
};


export default trainController;
