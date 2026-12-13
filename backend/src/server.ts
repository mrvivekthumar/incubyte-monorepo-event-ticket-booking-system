import dotenv from 'dotenv';
import { systemClock } from './lib/clock.js';
import { loadConfig } from './config/env.js';
import { createPrismaDatabaseChecker } from './health/databaseChecker.js';
import { disconnectPrisma, getPrismaClient } from './lib/prisma.js';
import { createApp } from './app.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createPrismaUserRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';

dotenv.config();

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const prisma = getPrismaClient();
const databaseChecker = createPrismaDatabaseChecker(prisma);
const authService = createAuthService(createPrismaUserRepository(prisma), config.jwtSecret);
const authRouter = createAuthRouter(authService);
const app = createApp({ databaseChecker, clock: systemClock, authRouter });

const server = app.listen(config.port, () => {
  console.log(`Server listening on port ${config.port}`);
});

let isShuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down gracefully...`);

  server.close(async (serverError) => {
    try {
      await disconnectPrisma();
      if (serverError) {
        console.error('Error closing HTTP server:', serverError);
        process.exit(1);
      }
      process.exit(0);
    } catch (error) {
      console.error('Error during shutdown:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
