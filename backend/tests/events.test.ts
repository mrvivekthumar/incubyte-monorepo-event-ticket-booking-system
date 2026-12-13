import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { disconnectPrisma } from '../src/lib/prisma.js';
import { authHeaderFor } from './helpers/auth.js';
import { resetDatabase } from './helpers/db.js';
import { createEvent, createUser } from './helpers/factories.js';
import { createTestApp } from './helpers/testApp.js';

describe('Events API — create & list upcoming', () => {
  const { app, prisma, clock, jwtSecret } = createTestApp('2026-12-20T10:00:00.000Z');

  beforeEach(async () => {
    clock.set('2026-12-20T10:00:00.000Z');
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  describe('POST /api/events', () => {
    const validPayload = {
      code: '  conf-2026 ',
      name: '  TypeScript Summit  ',
      venue: '  Bengaluru Convention Center  ',
      category: 'conference',
      startsAt: '2026-12-25T14:00:00.000Z',
      ticketPricePaise: 150000,
      seatsAvailable: 200,
    };

    it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
      const res = await request(app).post('/api/events').send(validPayload);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects non-admin users with 403 FORBIDDEN', async () => {
      const user = await createUser(prisma, { role: 'USER' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', authHeaderFor(user, jwtSecret))
        .send(validPayload);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('creates an event for ADMIN, normalizing code to trimmed uppercase', async () => {
      const admin = await createUser(prisma, { role: 'ADMIN' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', authHeaderFor(admin, jwtSecret))
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(String),
        code: 'CONF-2026',
        name: 'TypeScript Summit',
        venue: 'Bengaluru Convention Center',
        category: 'conference',
        startsAt: '2026-12-25T14:00:00.000Z',
        ticketPricePaise: 150000,
        seatsAvailable: 200,
      });
    });

    it('rejects duplicate event code regardless of casing with 409 EVENT_CODE_TAKEN', async () => {
      const admin = await createUser(prisma, { role: 'ADMIN' });
      await createEvent(prisma, { code: 'CONF-2026' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', authHeaderFor(admin, jwtSecret))
        .send({ ...validPayload, code: ' conf-2026 ' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
    });

    it('rejects invalid event payload with 400 VALIDATION_ERROR', async () => {
      const admin = await createUser(prisma, { role: 'ADMIN' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', authHeaderFor(admin, jwtSecret))
        .send({
          code: ' ',
          name: '',
          venue: 'Arena',
          category: 'invalid-cat',
          startsAt: 'not-a-date',
          ticketPricePaise: 0,
          seatsAvailable: -5,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events', () => {
    it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
      const res = await request(app).get('/api/events');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('lists upcoming events (startsAt >= now) sorted ascending, hiding past events', async () => {
      const user = await createUser(prisma, { role: 'USER' });

      await createEvent(prisma, {
        code: 'PAST-1',
        startsAt: new Date('2026-12-20T09:59:59.000Z'),
      });
      const exactNow = await createEvent(prisma, {
        code: 'NOW-1',
        startsAt: new Date('2026-12-20T10:00:00.000Z'),
      });
      const later = await createEvent(prisma, {
        code: 'LATER-1',
        startsAt: new Date('2026-12-25T18:00:00.000Z'),
      });
      const sooner = await createEvent(prisma, {
        code: 'SOONER-1',
        startsAt: new Date('2026-12-21T12:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { id: string }) => e.id)).toEqual([
        exactNow.id,
        sooner.id,
        later.id,
      ]);
    });
  });
});
