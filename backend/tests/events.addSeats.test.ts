import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-add-seats-1234';

function futureIso(daysAhead = 8): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

describe('POST /api/events/:id/add-seats', () => {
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

  async function loginAsAdmin(app: ReturnType<typeof buildApp>): Promise<string> {
    process.env.ADMIN_NAME = 'Admin User';
    process.env.ADMIN_EMAIL = 'admin@seats.test';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@seats.test',
      password: 'AdminPassword123!',
    });
    return res.body.token;
  }

  async function registerUser(app: ReturnType<typeof buildApp>): Promise<string> {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@seats.test',
      password: 'UserPassword123!',
    });
    return res.body.token;
  }

  async function createEvent(
    app: ReturnType<typeof buildApp>,
    adminToken: string,
    seatsAvailable = 0,
  ) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SEATS',
        name: 'Sold Out Show',
        venue: 'Main Stage',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 35,
        seatsAvailable,
      });
    return res.body.event as { id: string; seatsAvailable: number };
  }

  it('adds seats as ADMIN and makes a sold-out event bookable again', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const userToken = await registerUser(app);
    const event = await createEvent(app, adminToken, 0);

    const addRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(addRes.status).toBe(200);
    expect(addRes.body.event.seatsAvailable).toBe(50);

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(50);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.event.seatsAvailable).toBe(48);
  });

  it('rejects unauthenticated (401) and non-admin USER (403) requests', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const userToken = await registerUser(app);
    const event = await createEvent(app, adminToken, 10);

    const unauth = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 20 });
    expect(unauth.status).toBe(401);

    const nonAdmin = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 20 });
    expect(nonAdmin.status).toBe(403);
    expect(nonAdmin.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 404 for nonexistent event and 400 for invalid seat counts', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const event = await createEvent(app, adminToken, 10);

    const missing = await request(app)
      .post('/api/events/nonexistent-id/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(missing.status).toBe(404);

    for (const payload of [{}, { seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: '10' }]) {
      const invalidRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
    }

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.seatsAvailable).toBe(10);
  });
});
