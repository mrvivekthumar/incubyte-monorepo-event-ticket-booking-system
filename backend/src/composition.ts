import type { PrismaClient } from '@prisma/client';
import { createApp } from './app.js';
import { createPrismaDatabaseChecker } from './health/databaseChecker.js';
import type { Clock } from './lib/clock.js';
import { createPrismaUserRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createPrismaBookingRepository } from './modules/bookings/bookings.repository.js';
import { createBookingsRouter } from './modules/bookings/bookings.routes.js';
import { createBookingService } from './modules/bookings/bookings.service.js';
import { createPrismaEventRepository } from './modules/events/events.repository.js';
import { createEventsRouter } from './modules/events/events.routes.js';
import { createEventService } from './modules/events/events.service.js';

export interface CompositionOptions {
  prisma: PrismaClient;
  jwtSecret: string;
  clock: Clock;
  corsOrigin?: string;
}

export function createAppWithDependencies(options: CompositionOptions) {
  const databaseChecker = createPrismaDatabaseChecker(options.prisma);

  const userRepo = createPrismaUserRepository(options.prisma);
  const authService = createAuthService(userRepo, options.jwtSecret);
  const authRouter = createAuthRouter(authService);

  const bookingRepo = createPrismaBookingRepository(options.prisma);
  const bookingService = createBookingService(bookingRepo, options.clock);
  const bookingsRouter = createBookingsRouter(bookingService, options.jwtSecret);

  const eventRepo = createPrismaEventRepository(options.prisma);
  const eventService = createEventService(eventRepo, options.clock);
  const eventsRouter = createEventsRouter(eventService, bookingService, options.jwtSecret);

  return createApp({
    databaseChecker,
    clock: options.clock,
    corsOrigin: options.corsOrigin,
    authRouter,
    eventsRouter,
    bookingsRouter,
  });
}
