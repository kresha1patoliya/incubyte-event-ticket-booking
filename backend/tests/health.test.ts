import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { seedAdmin } from '../prisma/seed.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

describe('Infrastructure & Health Check', () => {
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

  it('returns 200 ok with database connected on GET /api/health', async () => {
    const app = createApp({
      prisma,
      corsOrigin: 'http://localhost:5173',
      jwtSecret: 'health-check-test-secret-key-1234',
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      database: 'connected',
    });
  });

  it('seeds an ADMIN user from environment variables without hardcoding credentials', async () => {
    process.env.ADMIN_NAME = 'Seeded Admin';
    process.env.ADMIN_EMAIL = 'seeded-admin@test.local';
    process.env.ADMIN_PASSWORD = 'TestAdminPassword123!';

    await seedAdmin(prisma);

    const admin = await prisma.user.findUnique({
      where: { email: 'seeded-admin@test.local' },
    });

    expect(admin).not.toBeNull();
    expect(admin?.role).toBe('ADMIN');
    expect(admin?.name).toBe('Seeded Admin');
    expect(admin?.passwordHash).not.toBe('TestAdminPassword123!');
  });
});
