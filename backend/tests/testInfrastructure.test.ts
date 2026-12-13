import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { systemClock } from '../src/lib/clock.js';
import { disconnectPrisma, getPrismaClient } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { createBooking, createEvent, createUser } from './helpers/factories.js';
import { createTestApp } from './helpers/testApp.js';

describe('test infrastructure', () => {
  const prisma = getPrismaClient();

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('inserts rows via factories and resets database between tests', async () => {
    const user = await createUser(prisma);
    const pastEvent = await createEvent(prisma, {
      startsAt: new Date('2020-01-01T10:00:00.000Z'),
      seatsAvailable: 2,
    });
    const booking = await createBooking(prisma, {
      userId: user.id,
      eventId: pastEvent.id,
      tickets: 2,
    });

    expect(booking.totalPricePaise).toBe(100000);
    expect(await prisma.booking.count()).toBe(1);

    await resetDatabase(prisma);
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.event.count()).toBe(0);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('provides a controllable fake clock and real systemClock', () => {
    const { clock } = createTestApp('2026-12-20T10:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-12-20T10:00:00.000Z');

    clock.advanceMs(60_000);
    expect(clock.now().toISOString()).toBe('2026-12-20T10:01:00.000Z');

    clock.set('2026-12-21T00:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-12-21T00:00:00.000Z');
    expect(systemClock.now()).toBeInstanceOf(Date);
  });
});
