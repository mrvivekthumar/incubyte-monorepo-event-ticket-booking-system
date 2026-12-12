import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { AppError } from '../src/errors/AppError.js';
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler.js';

function createErrorTestApp() {
  const app = express();
  app.use(express.json());

  app.get('/app-error', () => {
    throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
  });

  app.get('/zod-error', () => {
    z.object({ tickets: z.number().int().min(1) }).parse({ tickets: 0 });
  });

  app.get('/unexpected-sync', () => {
    throw new Error('sensitive database password details');
  });

  app.get('/unexpected-async', async () => {
    throw new Error('sensitive async stack failure');
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

describe('error handling middleware', () => {
  it('returns 404 JSON for unknown routes on the real app', async () => {
    const app = createApp({
      databaseChecker: { check: async () => true },
    });

    const res = await request(app).get('/api/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  it('returns 400 INVALID_JSON for malformed JSON bodies on the real app', async () => {
    const app = createApp({
      databaseChecker: { check: async () => true },
    });

    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  });

  it('maps AppError to its status, code, and message', async () => {
    const res = await request(createErrorTestApp()).get('/app-error');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'EVENT_CODE_TAKEN',
        message: 'Event code already exists',
      },
    });
  });

  it('maps ZodError to 400 VALIDATION_ERROR with field details', async () => {
    const res = await request(createErrorTestApp()).get('/zod-error');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe('Validation failed');
    expect(res.body.error.details).toHaveLength(1);
    expect(res.body.error.details[0].path).toBe('tickets');
  });

  it('returns generic 500 INTERNAL_ERROR without leaking internal details', async () => {
    const app = createErrorTestApp();

    const syncRes = await request(app).get('/unexpected-sync');
    expect(syncRes.status).toBe(500);
    expect(syncRes.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
    expect(syncRes.text).not.toContain('sensitive');

    const asyncRes = await request(app).get('/unexpected-async');
    expect(asyncRes.status).toBe(500);
    expect(asyncRes.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
    expect(asyncRes.text).not.toContain('sensitive');
  });
});
