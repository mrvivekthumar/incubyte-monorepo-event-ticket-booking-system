import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { disconnectPrisma } from '../src/lib/prisma.js';
import { authHeaderFor } from './helpers/auth.js';
import { resetDatabase } from './helpers/db.js';
import { createEvent, createUser } from './helpers/factories.js';
import { createTestApp } from './helpers/testApp.js';

describe('GET /api/events/search', () => {
  const { app, prisma, jwtSecret } = createTestApp('2026-12-20T10:00:00.000Z');

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  async function seedCatalog() {
    const rockFest = await createEvent(prisma, {
      code: 'ROCK-1',
      name: 'Indie Rock Night',
      venue: 'Mumbai Arena',
      category: 'concert',
      startsAt: new Date('2026-12-22T18:00:00.000Z'),
      ticketPricePaise: 100000,
    });

    const tsConf = await createEvent(prisma, {
      code: 'CONF-1',
      name: 'TypeScript Summit',
      venue: 'Bengaluru Tech Park',
      category: 'conference',
      startsAt: new Date('2026-12-25T09:00:00.000Z'),
      ticketPricePaise: 250000,
    });

    const cricketFinal = await createEvent(prisma, {
      code: 'SPRT-1',
      name: 'Championship Cricket Night',
      venue: 'Mumbai Stadium',
      category: 'sports',
      startsAt: new Date('2026-12-28T14:00:00.000Z'),
      ticketPricePaise: 500000,
    });

    const hamlet = await createEvent(prisma, {
      code: 'THTR-1',
      name: 'Hamlet Live',
      venue: 'Delhi Theatre House',
      category: 'theatre',
      startsAt: new Date('2026-12-30T19:00:00.000Z'),
      ticketPricePaise: 75000,
    });

    return { rockFest, tsConf, cricketFinal, hamlet };
  }

  it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/events/search');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('filters by partial case-insensitive name', async () => {
    const user = await createUser(prisma);
    const { rockFest, cricketFinal } = await seedCatalog();

    const res = await request(app)
      .get('/api/events/search')
      .query({ name: 'night' })
      .set('Authorization', authHeaderFor(user, jwtSecret));

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { id: string }) => e.id)).toEqual([
      rockFest.id,
      cricketFinal.id,
    ]);
  });

  it('filters by partial case-insensitive venue', async () => {
    const user = await createUser(prisma);
    const { rockFest, cricketFinal } = await seedCatalog();

    const res = await request(app)
      .get('/api/events/search')
      .query({ venue: 'MUMBAI' })
      .set('Authorization', authHeaderFor(user, jwtSecret));

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { id: string }) => e.id)).toEqual([
      rockFest.id,
      cricketFinal.id,
    ]);
  });

  it('filters by category', async () => {
    const user = await createUser(prisma);
    const { tsConf } = await seedCatalog();

    const res = await request(app)
      .get('/api/events/search')
      .query({ category: 'conference' })
      .set('Authorization', authHeaderFor(user, jwtSecret));

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { id: string }) => e.id)).toEqual([tsConf.id]);
  });

  it('filters by date range (from and to inclusive)', async () => {
    const user = await createUser(prisma);
    const { rockFest, tsConf } = await seedCatalog();

    const res = await request(app)
      .get('/api/events/search')
      .query({
        from: '2026-12-22T18:00:00.000Z',
        to: '2026-12-25T09:00:00.000Z',
      })
      .set('Authorization', authHeaderFor(user, jwtSecret));

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { id: string }) => e.id)).toEqual([rockFest.id, tsConf.id]);
  });

  it('filters by price range (minPrice and maxPrice inclusive)', async () => {
    const user = await createUser(prisma);
    const { rockFest, tsConf } = await seedCatalog();

    const res = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '100000', maxPrice: '250000' })
      .set('Authorization', authHeaderFor(user, jwtSecret));

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { id: string }) => e.id)).toEqual([rockFest.id, tsConf.id]);
  });

  it('combines multiple filters and returns empty list when nothing matches', async () => {
    const user = await createUser(prisma);
    const { rockFest } = await seedCatalog();

    const matched = await request(app)
      .get('/api/events/search')
      .query({
        name: 'rock',
        venue: 'mumbai',
        category: 'concert',
        minPrice: '50000',
        maxPrice: '150000',
      })
      .set('Authorization', authHeaderFor(user, jwtSecret));

    expect(matched.status).toBe(200);
    expect(matched.body.events.map((e: { id: string }) => e.id)).toEqual([rockFest.id]);

    const empty = await request(app)
      .get('/api/events/search')
      .query({ name: 'rock', category: 'sports' })
      .set('Authorization', authHeaderFor(user, jwtSecret));

    expect(empty.status).toBe(200);
    expect(empty.body.events).toEqual([]);
  });

  it('rejects invalid ranges and invalid filter values with 400 VALIDATION_ERROR', async () => {
    const user = await createUser(prisma);

    const badQueries = [
      { from: '2026-12-30T00:00:00.000Z', to: '2026-12-20T00:00:00.000Z' },
      { minPrice: '300000', maxPrice: '100000' },
      { minPrice: '-10' },
      { maxPrice: '12.5' },
      { category: 'festival' },
      { from: 'not-a-date' },
    ];

    for (const query of badQueries) {
      const res = await request(app)
        .get('/api/events/search')
        .query(query)
        .set('Authorization', authHeaderFor(user, jwtSecret));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});
