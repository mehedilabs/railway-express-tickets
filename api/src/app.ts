import cors from 'cors';
import express, { type Express } from 'express';

import { env } from './config/env.ts';
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts';
import router from './routes/index.ts';

const app: Express = express();

app.disable('x-powered-by');

app.use(
  cors({
    origin: env.webOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
    credentials: false,
    maxAge: 600,
  }),
);

app.use(express.json({ limit: '32kb' }));

app.use('/api/v1', router);

app.get('/', (_req, res) => {
  res.send('Hello Railway!');
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
