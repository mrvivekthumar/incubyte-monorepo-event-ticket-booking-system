import { Router } from 'express';
import type { DatabaseChecker } from '../health/databaseChecker.js';

export function createHealthRouter(databaseChecker: DatabaseChecker): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      const isHealthy = await databaseChecker.check();
      if (isHealthy) {
        res.status(200).json({ status: 'ok', database: 'up' });
        return;
      }
    } catch {
      // Handled as down below
    }

    res.status(503).json({ status: 'error', database: 'down' });
  });

  return router;
}
