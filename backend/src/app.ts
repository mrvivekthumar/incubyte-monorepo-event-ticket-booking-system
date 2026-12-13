import express from 'express';
import type { Router } from 'express';
import type { DatabaseChecker } from './health/databaseChecker.js';
import type { Clock } from './lib/clock.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createHealthRouter } from './routes/health.js';
import cors from 'cors';

export interface CreateAppOptions {
  databaseChecker: DatabaseChecker;
  clock?: Clock;
  authRouter?: Router;
  eventsRouter?: Router;
  bookingsRouter?: Router;
  corsOrigin?: string;
}

export function createApp(options: CreateAppOptions) {
  const app = express();

  app.use(cors({ origin: options.corsOrigin ?? 'http://localhost:5173' }));

  app.use(express.json());
  app.use('/api/health', createHealthRouter(options.databaseChecker));

  if (options.authRouter) {
    app.use('/api/auth', options.authRouter);
  }

  if (options.eventsRouter) {
    app.use('/api/events', options.eventsRouter);
  }

  if (options.bookingsRouter) {
    app.use('/api/bookings', options.bookingsRouter);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
