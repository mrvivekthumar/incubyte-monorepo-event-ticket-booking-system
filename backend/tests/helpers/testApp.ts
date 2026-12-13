import { createAppWithDependencies } from '../../src/composition.js';
import { getPrismaClient } from '../../src/lib/prisma.js';
import { FakeClock } from './clock.js';

const TEST_JWT_SECRET = 'test-jwt-secret-with-at-least-16-chars';

export function createTestApp(initialTime = '2026-12-20T10:00:00.000Z') {
  const prisma = getPrismaClient();
  const clock = new FakeClock(initialTime);
  const app = createAppWithDependencies({
    prisma,
    jwtSecret: TEST_JWT_SECRET,
    clock,
  });

  return { app, prisma, clock, jwtSecret: TEST_JWT_SECRET };
}
