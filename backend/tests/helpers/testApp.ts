import { createApp } from '../../src/app.js';
import { createPrismaDatabaseChecker } from '../../src/health/databaseChecker.js';
import { getPrismaClient } from '../../src/lib/prisma.js';
import { FakeClock } from './clock.js';

export function createTestApp(initialTime = '2026-12-20T10:00:00.000Z') {
  const prisma = getPrismaClient();
  const clock = new FakeClock(initialTime);
  const app = createApp({
    databaseChecker: createPrismaDatabaseChecker(prisma),
    clock,
  });

  return { app, prisma, clock };
}
