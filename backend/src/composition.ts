import type { PrismaClient } from '@prisma/client';
import { createApp } from './app.js';
import { createPrismaDatabaseChecker } from './health/databaseChecker.js';
import type { Clock } from './lib/clock.js';
import { createPrismaUserRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';

export interface CompositionOptions {
  prisma: PrismaClient;
  jwtSecret: string;
  clock: Clock;
}

export function createAppWithDependencies(options: CompositionOptions) {
  const databaseChecker = createPrismaDatabaseChecker(options.prisma);

  const userRepo = createPrismaUserRepository(options.prisma);
  const authService = createAuthService(userRepo, options.jwtSecret);
  const authRouter = createAuthRouter(authService);

  return createApp({
    databaseChecker,
    clock: options.clock,
    authRouter,
  });
}
