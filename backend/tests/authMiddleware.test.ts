import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const TEST_SECRET = 'test-jwt-secret-with-at-least-16-chars';

function createMiddlewareTestApp() {
  const app = express();
  const auth = authenticate(TEST_SECRET);

  app.get('/protected', auth, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.get('/admin', auth, requireRole('ADMIN'), (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use(errorHandler);
  return app;
}

describe('auth middleware', () => {
  it('rejects requests without an Authorization header with 401 UNAUTHENTICATED', async () => {
    const res = await request(createMiddlewareTestApp()).get('/protected');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects non-Bearer Authorization headers with 401 UNAUTHENTICATED', async () => {
    const res = await request(createMiddlewareTestApp())
      .get('/protected')
      .set('Authorization', 'Basic dXNlcjpwYXNz');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects invalid or tampered tokens with 401 UNAUTHENTICATED', async () => {
    const wrongSecretToken = jwt.sign(
      { userId: 'user-1', email: 'u@example.com', role: 'USER' },
      'wrong-secret-key-123456',
    );

    const res = await request(createMiddlewareTestApp())
      .get('/protected')
      .set('Authorization', `Bearer ${wrongSecretToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects expired tokens with 401 UNAUTHENTICATED', async () => {
    const expiredToken = jwt.sign(
      { userId: 'user-1', email: 'u@example.com', role: 'USER' },
      TEST_SECRET,
      { expiresIn: -10 },
    );

    const res = await request(createMiddlewareTestApp())
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('attaches decoded user payload for a valid Bearer token', async () => {
    const token = jwt.sign({ userId: 'user-1', email: 'u@example.com', role: 'USER' }, TEST_SECRET);

    const res = await request(createMiddlewareTestApp())
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      userId: 'user-1',
      email: 'u@example.com',
      role: 'USER',
    });
  });

  it('rejects USER role from ADMIN-only routes with 403 FORBIDDEN', async () => {
    const userToken = jwt.sign(
      { userId: 'user-1', email: 'u@example.com', role: 'USER' },
      TEST_SECRET,
    );

    const res = await request(createMiddlewareTestApp())
      .get('/admin')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows ADMIN role on ADMIN-only routes', async () => {
    const adminToken = jwt.sign(
      { userId: 'admin-1', email: 'a@example.com', role: 'ADMIN' },
      TEST_SECRET,
    );

    const res = await request(createMiddlewareTestApp())
      .get('/admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
