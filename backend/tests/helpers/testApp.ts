import { createApp } from '../../src/app.js';
import { createPrismaDatabaseChecker } from '../../src/health/databaseChecker.js';
import { getPrismaClient } from '../../src/lib/prisma.js';
import { createPrismaUserRepository } from '../../src/modules/auth/auth.repository.js';
import { createAuthRouter } from '../../src/modules/auth/auth.routes.js';
import { createAuthService } from '../../src/modules/auth/auth.service.js';
import { FakeClock } from './clock.js';

const TEST_JWT_SECRET = 'test-jwt-secret-with-at-least-16-chars';

export function createTestApp(initialTime = '2026-12-20T10:00:00.000Z') {
  const prisma = getPrismaClient();
  const clock = new FakeClock(initialTime);
  const authService = createAuthService(createPrismaUserRepository(prisma), TEST_JWT_SECRET);
  const app = createApp({
    databaseChecker: createPrismaDatabaseChecker(prisma),
    clock,
    authRouter: createAuthRouter(authService),
  });

  return { app, prisma, clock, jwtSecret: TEST_JWT_SECRET };
}
