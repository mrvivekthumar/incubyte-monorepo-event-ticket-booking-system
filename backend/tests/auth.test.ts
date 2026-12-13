import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { disconnectPrisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { createUser } from './helpers/factories.js';
import { createTestApp } from './helpers/testApp.js';

describe('POST /api/auth/register', () => {
  const { app, prisma } = createTestApp();

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('registers a user, hashes the password in Postgres, and returns 201 with token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '  Alice Johnson  ',
      email: 'Alice@Example.com',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.token.length).toBeGreaterThan(0);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'alice@example.com' },
    });
    expect(dbUser.passwordHash).not.toBe('password123');
    expect(bcrypt.compareSync('password123', dbUser.passwordHash)).toBe(true);
  });

  it('rejects duplicate email regardless of casing or surrounding spaces with 409 EMAIL_TAKEN', async () => {
    await createUser(prisma, { email: 'alice@example.com' });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: '  ALICE@example.com ',
      password: 'password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('assigns USER role even if role ADMIN is sent in payload', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'password123',
      role: 'ADMIN',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');

    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'sneaky@example.com' },
    });
    expect(dbUser.role).toBe('USER');
  });

  it('rejects invalid input with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });
});

describe('POST /api/auth/login', () => {
  const { app, prisma, jwtSecret } = createTestApp();

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('logs in an existing user with trimmed case-insensitive email and returns a valid JWT', async () => {
    const passwordHash = await bcrypt.hash('secret123', 10);
    const user = await createUser(prisma, {
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash,
      role: 'ADMIN',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: '  ADMIN@Example.com ',
      password: 'secret123',
    });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: user.id,
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'ADMIN',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const decoded = jwt.verify(res.body.token, jwtSecret);
    expect(decoded).toMatchObject({
      userId: user.id,
      email: 'admin@example.com',
      role: 'ADMIN',
    });
  });

  it('rejects wrong password with 401 INVALID_CREDENTIALS', async () => {
    const passwordHash = await bcrypt.hash('correct-pass', 10);
    await createUser(prisma, {
      email: 'user@example.com',
      passwordHash,
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'wrong-password',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects unknown user with 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'missing@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects invalid login input with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'bad-email',
      password: '',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
