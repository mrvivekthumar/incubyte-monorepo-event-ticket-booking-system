import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { disconnectPrisma } from '../src/lib/prisma.js';
import { authHeaderFor } from './helpers/auth.js';
import { resetDatabase } from './helpers/db.js';
import { createBooking, createEvent, createUser } from './helpers/factories.js';
import { createTestApp } from './helpers/testApp.js';

describe('Bookings API — book & list my bookings', () => {
  const { app, prisma, clock, jwtSecret } = createTestApp('2026-12-20T10:00:00.000Z');

  beforeEach(async () => {
    clock.set('2026-12-20T10:00:00.000Z');
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  describe('POST /api/events/:id/book', () => {
    it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
      const event = await createEvent(prisma);

      const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 2 });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('forbids ADMIN users from booking tickets with 403 FORBIDDEN', async () => {
      const admin = await createUser(prisma, { role: 'ADMIN' });
      const event = await createEvent(prisma, { seatsAvailable: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', authHeaderFor(admin, jwtSecret))
        .send({ tickets: 1 });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects 0, negative, decimal, non-numeric, or missing tickets without changing seats', async () => {
      const user = await createUser(prisma);
      const event = await createEvent(prisma, { seatsAvailable: 10 });

      for (const badBody of [
        { tickets: 0 },
        { tickets: -2 },
        { tickets: 1.5 },
        { tickets: '2' },
        {},
      ]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', authHeaderFor(user, jwtSecret))
          .send(badBody);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      const fresh = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(fresh.seatsAvailable).toBe(10);
    });

    it('returns 404 EVENT_NOT_FOUND for unknown event', async () => {
      const user = await createUser(prisma);

      const res = await request(app)
        .post(`/api/events/${randomUUID()}/book`)
        .set('Authorization', authHeaderFor(user, jwtSecret))
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('rejects booking past or already-started events with 409 EVENT_ALREADY_STARTED', async () => {
      const user = await createUser(prisma);
      const pastEvent = await createEvent(prisma, {
        startsAt: new Date('2026-12-20T09:59:59.000Z'),
        seatsAvailable: 10,
      });
      const startedNowEvent = await createEvent(prisma, {
        startsAt: new Date('2026-12-20T10:00:00.000Z'),
        seatsAvailable: 10,
      });

      for (const evt of [pastEvent, startedNowEvent]) {
        const res = await request(app)
          .post(`/api/events/${evt.id}/book`)
          .set('Authorization', authHeaderFor(user, jwtSecret))
          .send({ tickets: 2 });

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
        const fresh = await prisma.event.findUniqueOrThrow({ where: { id: evt.id } });
        expect(fresh.seatsAvailable).toBe(10);
      }
    });

    it('rejects booking more tickets than available seats without changing seats', async () => {
      const user = await createUser(prisma);
      const event = await createEvent(prisma, { seatsAvailable: 3 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', authHeaderFor(user, jwtSecret))
        .send({ tickets: 4 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('NOT_ENOUGH_SEATS');

      const fresh = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(fresh.seatsAvailable).toBe(3);
    });

    it('books tickets atomically, snapshots total price, and preserves snapshot after price change', async () => {
      const admin = await createUser(prisma, { role: 'ADMIN' });
      const user = await createUser(prisma, { role: 'USER' });
      const event = await createEvent(prisma, {
        code: 'SNAP-1',
        startsAt: new Date('2026-12-25T18:00:00.000Z'),
        ticketPricePaise: 50000,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', authHeaderFor(user, jwtSecret))
        .send({ tickets: 2 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        id: expect.any(String),
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalPricePaise: 100000,
        status: 'CONFIRMED',
        bookedAt: '2026-12-20T10:00:00.000Z',
        cancelledAt: null,
      });

      const freshEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(freshEvent.seatsAvailable).toBe(8);

      // Admin later raises ticket price — existing booking snapshot must remain 100000
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', authHeaderFor(admin, jwtSecret))
        .send({
          code: event.code,
          name: event.name,
          venue: event.venue,
          category: event.category,
          startsAt: event.startsAt.toISOString(),
          ticketPricePaise: 90000,
          seatsAvailable: freshEvent.seatsAvailable,
        });

      const myRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(myRes.status).toBe(200);
      expect(myRes.body.bookings).toHaveLength(1);
      expect(myRes.body.bookings[0].totalPricePaise).toBe(100000);
    });

    it('prevents overselling under concurrent booking requests', async () => {
      const user1 = await createUser(prisma);
      const user2 = await createUser(prisma);
      const event = await createEvent(prisma, { seatsAvailable: 5 });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', authHeaderFor(user1, jwtSecret))
          .send({ tickets: 3 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', authHeaderFor(user2, jwtSecret))
          .send({ tickets: 3 }),
      ]);

      expect([res1.status, res2.status].sort((a, b) => a - b)).toEqual([201, 409]);

      const fresh = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(fresh.seatsAvailable).toBe(2);
      expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(1);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
      const res = await request(app).get('/api/bookings/me');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('returns only the logged-in user bookings ordered newest first with event details', async () => {
      const user1 = await createUser(prisma);
      const user2 = await createUser(prisma);
      const admin = await createUser(prisma, { role: 'ADMIN' });
      const event = await createEvent(prisma, { name: 'Jazz Evening' });

      const older = await createBooking(prisma, {
        userId: user1.id,
        eventId: event.id,
        bookedAt: new Date('2026-12-20T09:00:00.000Z'),
      });
      const newer = await createBooking(prisma, {
        userId: user1.id,
        eventId: event.id,
        bookedAt: new Date('2026-12-20T09:30:00.000Z'),
      });
      await createBooking(prisma, { userId: user2.id, eventId: event.id });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', authHeaderFor(user1, jwtSecret));

      expect(res.status).toBe(200);
      expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([newer.id, older.id]);
      expect(res.body.bookings[0].event.name).toBe('Jazz Evening');

      const adminRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', authHeaderFor(admin, jwtSecret));

      expect(adminRes.status).toBe(200);
      expect(adminRes.body.bookings).toEqual([]);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
      const booking = await createBooking(prisma);

      const res = await request(app).post(`/api/bookings/${booking.id}/cancel`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects invalid booking UUID with 400 VALIDATION_ERROR', async () => {
      const user = await createUser(prisma);

      const res = await request(app)
        .post('/api/bookings/not-a-uuid/cancel')
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 BOOKING_NOT_FOUND when booking does not exist', async () => {
      const user = await createUser(prisma);

      const res = await request(app)
        .post(`/api/bookings/${randomUUID()}/cancel`)
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
    });

    it('rejects cancelling another user booking with 403 FORBIDDEN without changing seats', async () => {
      const owner = await createUser(prisma);
      const otherUser = await createUser(prisma);
      const event = await createEvent(prisma, {
        startsAt: new Date('2026-12-25T18:00:00.000Z'),
        seatsAvailable: 10,
      });
      const booking = await createBooking(prisma, {
        userId: owner.id,
        eventId: event.id,
        tickets: 2,
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', authHeaderFor(otherUser, jwtSecret));

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');

      const freshBooking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      const freshEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(freshBooking.status).toBe('CONFIRMED');
      expect(freshEvent.seatsAvailable).toBe(10);
    });

    it('rejects cancelling at or after event start time with 409 EVENT_ALREADY_STARTED', async () => {
      const user = await createUser(prisma);
      const event = await createEvent(prisma, {
        startsAt: new Date('2026-12-25T18:00:00.000Z'),
        seatsAvailable: 10,
      });
      const booking = await createBooking(prisma, {
        userId: user.id,
        eventId: event.id,
        tickets: 3,
      });

      clock.set('2026-12-25T18:00:00.000Z');

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');

      const freshBooking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      const freshEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(freshBooking.status).toBe('CONFIRMED');
      expect(freshEvent.seatsAvailable).toBe(10);
    });

    it('cancels a booking, sets cancelledAt, returns seats, and blocks a second cancel', async () => {
      const user = await createUser(prisma);
      const event = await createEvent(prisma, {
        startsAt: new Date('2026-12-25T18:00:00.000Z'),
        seatsAvailable: 8,
      });
      const booking = await createBooking(prisma, {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
      });

      clock.set('2026-12-22T12:00:00.000Z');

      const cancelRes = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: booking.id,
        status: 'CANCELLED',
        cancelledAt: '2026-12-22T12:00:00.000Z',
      });

      const freshEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(freshEvent.seatsAvailable).toBe(10);

      const secondCancelRes = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(secondCancelRes.status).toBe(409);
      expect(secondCancelRes.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

      const afterSecond = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(afterSecond.seatsAvailable).toBe(10);
    });

    it('prevents returning seats twice under concurrent cancel requests', async () => {
      const user = await createUser(prisma);
      const event = await createEvent(prisma, {
        startsAt: new Date('2026-12-25T18:00:00.000Z'),
        seatsAvailable: 5,
      });
      const booking = await createBooking(prisma, {
        userId: user.id,
        eventId: event.id,
        tickets: 4,
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${booking.id}/cancel`)
          .set('Authorization', authHeaderFor(user, jwtSecret)),
        request(app)
          .post(`/api/bookings/${booking.id}/cancel`)
          .set('Authorization', authHeaderFor(user, jwtSecret)),
      ]);

      expect([res1.status, res2.status].sort((a, b) => a - b)).toEqual([200, 409]);

      const freshEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(freshEvent.seatsAvailable).toBe(9);
    });
  });
});
