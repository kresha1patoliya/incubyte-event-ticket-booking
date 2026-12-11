import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-auth-tests-1234';

describe('POST /api/auth/register', () => {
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
    } as Parameters<typeof createApp>[0] & { jwtSecret: string; jwtExpiresIn: string });
  }

  it('registers a new user, hashes password with bcrypt, and omits sensitive fields', async () => {
    const app = buildApp();

    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice Walker',
      email: '  Alice.Walker@Example.com  ',
      password: 'StrongPassword123!',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toBeDefined();
    expect(response.body.user.id).toEqual(expect.any(String));
    expect(response.body.user.name).toBe('Alice Walker');
    expect(response.body.user.email).toBe('alice.walker@example.com');
    expect(response.body.user.role).toBe('USER');
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.token).toEqual(expect.any(String));

    const storedUser = await prisma.user.findUnique({
      where: { email: 'alice.walker@example.com' },
    });
    expect(storedUser).not.toBeNull();
    expect(storedUser?.passwordHash).not.toBe('StrongPassword123!');
    expect(storedUser?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare('StrongPassword123!', storedUser!.passwordHash)).toBe(true);
  });

  it('rejects duplicate email registration with 409 Conflict', async () => {
    const app = buildApp();

    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'duplicate@example.com',
      password: 'Password123!',
    });

    const duplicateResponse = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'DUPLICATE@example.com',
      password: 'AnotherPassword123!',
    });

    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body.error).toBeDefined();
    expect(duplicateResponse.body.error.code).toBe('CONFLICT');
  });

  it('rejects missing or invalid registration fields with 400 Bad Request', async () => {
    const app = buildApp();

    const missingFields = await request(app).post('/api/auth/register').send({});
    expect(missingFields.status).toBe(400);
    expect(missingFields.body.error.code).toBe('VALIDATION_ERROR');

    const invalidEmail = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'not-an-email',
      password: 'Password123!',
    });
    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.error.code).toBe('VALIDATION_ERROR');

    const shortPassword = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'short',
    });
    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents privilege escalation when a registration payload attempts to set role ADMIN', async () => {
    const app = buildApp();

    const response = await request(app).post('/api/auth/register').send({
      name: 'Attacker User',
      email: 'attacker@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    if (response.status === 201) {
      expect(response.body.user.role).toBe('USER');
      const storedUser = await prisma.user.findUnique({
        where: { email: 'attacker@example.com' },
      });
      expect(storedUser?.role).toBe('USER');
    } else {
      expect(response.status).toBe(400);
      const storedUser = await prisma.user.findUnique({
        where: { email: 'attacker@example.com' },
      });
      expect(storedUser).toBeNull();
    }
  });
});
