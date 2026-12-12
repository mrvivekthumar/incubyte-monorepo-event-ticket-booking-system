import express from 'express';
import type { DatabaseChecker } from './health/databaseChecker.js';
import { createHealthRouter } from './routes/health.js';

export interface CreateAppOptions {
  databaseChecker: DatabaseChecker;
}

export function createApp(options: CreateAppOptions) {
  const app = express();

  app.use(express.json());
  app.use('/api/health', createHealthRouter(options.databaseChecker));

  return app;
}
