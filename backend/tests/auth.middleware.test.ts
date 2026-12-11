import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { authenticate, requireRole } from '../src/middlewares/authMiddleware.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { JwtTokenService } from '../src/services/tokenService.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-middleware-tests-1234';

describe('Authentication and Role Authorization Middlewares', () => {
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

  function buildAuthApp() {
    return createApp({
      prisma,
      corsOrigin: 'http://localhost:5173',
      jwtSecret: TEST_JWT_SECRET,
      jwtExpiresIn: '1h',
    });
  }

  function buildProtectedTestApp() {
    const app = express();
    const tokenService = new JwtTokenService(TEST_JWT_SECRET, '1h');
    const authMiddleware = authenticate(tokenService);

    app.get('/protected', authMiddleware, (req, res) => {
      res.status(200).json({ user: req.user });
    });

    app.get('/admin-only', authMiddleware, requireRole('ADMIN'), (req, res) => {
      res.status(200).json({ ok: true, user: req.user });
    });

    app.use(errorHandler);
    return app;
  }

  it('rejects requests with missing authentication token (401)', async () => {
    const app = buildProtectedTestApp();

    const noHeader = await request(app).get('/protected');
    expect(noHeader.status).toBe(401);
    expect(noHeader.body.error.code).toBe('UNAUTHORIZED');

    const emptyBearer = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);
    expect(emptyBearer.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects requests with invalid or wrong-scheme tokens (401)', async () => {
    const app = buildProtectedTestApp();

    const malformed = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(malformed.status).toBe(401);
    expect(malformed.body.error.code).toBe('UNAUTHORIZED');

    const wrongSecretToken = jwt.sign(
      { email: 'user@example.com', role: 'USER' },
      'completely-different-secret-key-1234',
      { subject: 'user-1', expiresIn: '1h' },
    );
    const wrongSignature = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${wrongSecretToken}`);
    expect(wrongSignature.status).toBe(401);

    const basicScheme = await request(app)
      .get('/protected')
      .set('Authorization', 'Basic dXNlcjpwYXNz');
    expect(basicScheme.status).toBe(401);
  });

  it('rejects requests with expired authentication tokens (401)', async () => {
    const app = buildProtectedTestApp();
    const expiredToken = jwt.sign(
      { email: 'user@example.com', role: 'USER' },
      TEST_JWT_SECRET,
      { subject: 'user-1', expiresIn: '-1s' },
    );

    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(response.body.error.message).toMatch(/expired/i);
  });

  it('allows valid authenticated requests and attaches user context to req.user', async () => {
    const authApp = buildAuthApp();
    const protectedApp = buildProtectedTestApp();

    const registerRes = await request(authApp).post('/api/auth/register').send({
      name: 'Valid User',
      email: 'valid@example.com',
      password: 'Password123!',
    });

    const response = await request(protectedApp)
      .get('/protected')
      .set('Authorization', `Bearer ${registerRes.body.token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: registerRes.body.user.id,
      email: 'valid@example.com',
      role: 'USER',
    });
  });

  it('denies USER access to admin-only routes including escalation attempts (403)', async () => {
    const authApp = buildAuthApp();
    const protectedApp = buildProtectedTestApp();

    const escalationAttempt = await request(authApp).post('/api/auth/register').send({
      name: 'Escalation User',
      email: 'escalate@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    const response = await request(protectedApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${escalationAttempt.body.token}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('allows seeded ADMIN user access to admin-only routes (200)', async () => {
    const authApp = buildAuthApp();
    const protectedApp = buildProtectedTestApp();

    process.env.ADMIN_NAME = 'Admin User';
    process.env.ADMIN_EMAIL = 'admin@test.local';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const loginRes = await request(authApp).post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminPassword123!',
    });

    const response = await request(protectedApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.user.role).toBe('ADMIN');
  });
});
