import { ObjectId } from 'mongodb';
import type { Train } from './train.model.ts';

const fakeTrains: Train[] = [
  {
    _id: new ObjectId(),
    name: 'Demo Express 101',
    origin: 'Dhaka',
    destination: 'Chattogram',
    departureTime: '07:00',
    arrivalTime: '13:30',
    timezone: 'Asia/Dhaka',
    fare: {
      amountMinor: 75000,
      currency: 'BDT',
    },
    capacity: 100,
    confirmedCount: 35,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    _id: new ObjectId(),
    name: 'Demo Express 102',
    origin: 'Dhaka',
    destination: 'Sylhet',
    departureTime: '21:00',
    arrivalTime: '05:00',
    timezone: 'Asia/Dhaka',
    fare: {
      amountMinor: 95000,
      currency: 'BDT',
    },
    capacity: 100,
    confirmedCount: 60,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const loadAllTrains = async (): Promise<Train[]> => {
  return fakeTrains;
};

const trainService = {
  loadAllTrains,
};

export default trainService;