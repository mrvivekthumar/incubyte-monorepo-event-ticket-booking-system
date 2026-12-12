import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPrismaDatabaseChecker } from '../src/health/databaseChecker.js';
import { disconnectPrisma, getPrismaClient } from '../src/lib/prisma.js';

describe('GET /api/health', () => {
  it('returns 200 with status ok and database up when checker succeeds', async () => {
    const app = createApp({
      databaseChecker: { check: async () => true },
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('returns 503 with status error and database down when checker returns false', async () => {
    const app = createApp({
      databaseChecker: { check: async () => false },
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', database: 'down' });
  });

  it('returns 503 with status error and database down when checker throws', async () => {
    const app = createApp({
      databaseChecker: {
        check: async () => {
          throw new Error('Connection refused');
        },
      },
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', database: 'down' });
  });
});

describe('GET /api/health (PostgreSQL integration)', () => {
  afterAll(async () => {
    await disconnectPrisma();
  });

  it('reports database up against the real test database on port 5433', async () => {
    const databaseChecker = createPrismaDatabaseChecker(getPrismaClient());
    const app = createApp({ databaseChecker });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });
});
