import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-login-tests-1234';

describe('POST /api/auth/login', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = setupTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  function buildApp() {
    return createApp({
      prisma,
      corsOrigin: 'http://localhost:5173',
      jwtSecret: TEST_JWT_SECRET,
      jwtExpiresIn: '1h',
    });
  }

  it('logs in a registered user and returns a valid JWT and sanitized user object', async () => {
    const app = buildApp();

    await request(app).post('/api/auth/register').send({
      name: 'Alice Walker',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });

    const response = await request(app).post('/api/auth/login').send({
      email: '  ALICE@example.com ',
      password: 'StrongPassword123!',
    });

    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: 'Alice Walker',
        email: 'alice@example.com',
        role: 'USER',
      }),
    );
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.password).toBeUndefined();

    const decoded = jwt.verify(response.body.token, TEST_JWT_SECRET) as jwt.JwtPayload;
    expect(decoded.sub).toBe(response.body.user.id);
    expect(decoded.email).toBe('alice@example.com');
    expect(decoded.role).toBe('USER');
  });

  it('logs in a seeded ADMIN user and issues an ADMIN JWT', async () => {
    const app = buildApp();
    process.env.ADMIN_NAME = 'Admin User';
    process.env.ADMIN_EMAIL = 'admin@test.local';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const response = await request(app).post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminPassword123!',
    });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('ADMIN');
    const decoded = jwt.verify(response.body.token, TEST_JWT_SECRET) as jwt.JwtPayload;
    expect(decoded.role).toBe('ADMIN');
  });

  it('rejects incorrect password with 401 Unauthorized', async () => {
    const app = buildApp();

    await request(app).post('/api/auth/register').send({
      name: 'Alice Walker',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword123!',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(response.body.token).toBeUndefined();
  });

  it('rejects nonexistent user login with 401 Unauthorized and generic message', async () => {
    const app = buildApp();

    const response = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'AnyPassword123!',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(response.body.error.message).toBe('Invalid email or password');
  });

  it('rejects missing or invalid login fields with 400 Bad Request', async () => {
    const app = buildApp();

    const emptyBody = await request(app).post('/api/auth/login').send({});
    expect(emptyBody.status).toBe(400);
    expect(emptyBody.body.error.code).toBe('VALIDATION_ERROR');

    const invalidEmail = await request(app).post('/api/auth/login').send({
      email: 'bad-email',
      password: 'SomePassword123!',
    });
    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.error.code).toBe('VALIDATION_ERROR');
  });
});
