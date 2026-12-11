import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-booking-history-1234';

function futureIso(daysAhead = 10): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

describe('GET /api/bookings/me', () => {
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
    process.env.ADMIN_EMAIL = 'admin@history.test';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@history.test',
      password: 'AdminPassword123!',
    });
    return res.body.token;
  }

  async function registerUser(
    app: ReturnType<typeof buildApp>,
    email: string,
    name: string,
  ) {
    const res = await request(app).post('/api/auth/register').send({
      name,
      email,
      password: 'UserPassword123!',
    });
    return res.body as { token: string; user: { id: string } };
  }

  it('rejects unauthenticated requests with 401 Unauthorized', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });

  it('returns an empty list when the logged-in user has no bookings', async () => {
    const app = buildApp();
    const { token } = await registerUser(app, 'empty@history.test', 'Empty User');

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ bookings: [] });
  });

  it('returns only the authenticated user bookings with event details and statuses', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const alice = await registerUser(app, 'alice@history.test', 'Alice');
    const bob = await registerUser(app, 'bob@history.test', 'Bob');

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-HIST',
        name: 'Tech Summit',
        venue: 'Grand Hall',
        category: 'conference',
        dateTime: futureIso(12),
        ticketPrice: 45,
        seatsAvailable: 50,
      });
    const eventId = eventRes.body.event.id as string;

    const aliceBooking1 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 2 });
    const aliceBooking2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 1 });
    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ tickets: 4 });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(2);
    expect(res.body.bookings.every((b: { userId: string }) => b.userId === alice.user.id)).toBe(
      true,
    );
    expect(res.body.bookings.map((b: { id: string }) => b.id)).toContain(
      aliceBooking1.body.booking.id,
    );
    expect(res.body.bookings.map((b: { id: string }) => b.id)).toContain(
      aliceBooking2.body.booking.id,
    );
    expect(res.body.bookings[0]).toEqual(
      expect.objectContaining({
        status: 'confirmed',
        event: expect.objectContaining({
          eventCode: 'EVT-HIST',
          name: 'Tech Summit',
        }),
      }),
    );
  });
});
