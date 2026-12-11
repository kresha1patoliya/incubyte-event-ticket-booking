import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-booking-cancel-1234';

function futureIso(daysAhead = 10): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo = 1): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('POST /api/bookings/:id/cancel', () => {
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
    process.env.ADMIN_EMAIL = 'admin@cancel.test';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@cancel.test',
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

  async function createEvent(
    app: ReturnType<typeof buildApp>,
    adminToken: string,
    seatsAvailable = 20,
  ) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-CANCEL',
        name: 'Jazz Evening',
        venue: 'Blue Hall',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 30,
        seatsAvailable,
      });
    return res.body.event as { id: string; seatsAvailable: number };
  }

  it('rejects unauthenticated cancellation with 401 Unauthorized', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/bookings/some-id/cancel');
    expect(res.status).toBe(401);
  });

  it('cancels own booking before event start and restores seatsAvailable', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const alice = await registerUser(app, 'alice@cancel.test', 'Alice');
    const event = await createEvent(app, adminToken, 20);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.booking.id as string;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');
    expect(cancelRes.body.booking.event.seatsAvailable).toBe(20);

    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.seatsAvailable).toBe(20);

    const historyRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(historyRes.body.bookings[0].status).toBe('cancelled');
  });

  it('returns 404 for nonexistent booking and 403 when another user or admin tries to cancel', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const alice = await registerUser(app, 'alice2@cancel.test', 'Alice');
    const bob = await registerUser(app, 'bob2@cancel.test', 'Bob');
    const event = await createEvent(app, adminToken, 10);

    const missing = await request(app)
      .post('/api/bookings/nonexistent-booking/cancel')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(missing.status).toBe(404);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.booking.id as string;

    const bobCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobCancel.status).toBe(403);

    const adminCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminCancel.status).toBe(403);

    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.seatsAvailable).toBe(7);
  });

  it('prevents repeated cancellation (409) and restores seats only once', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const alice = await registerUser(app, 'alice3@cancel.test', 'Alice');
    const event = await createEvent(app, adminToken, 10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.booking.id as string;

    const firstCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(firstCancel.status).toBe(200);

    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(secondCancel.status).toBe(409);
    expect(secondCancel.body.error.code).toBe('CONFLICT');

    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.seatsAvailable).toBe(10);
  });

  it('rejects cancellation after event start (400) and rolls back any status/seat changes', async () => {
    const app = buildApp();
    const alice = await registerUser(app, 'alice4@cancel.test', 'Alice');

    const startedEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-STARTED',
        name: 'Already Started',
        venue: 'Main Hall',
        category: 'concert',
        dateTime: new Date(pastIso(1)),
        ticketPriceCents: 2500,
        seatsAvailable: 8,
      },
    });
    const booking = await prisma.booking.create({
      data: {
        userId: alice.user.id,
        eventId: startedEvent.id,
        tickets: 2,
        totalPriceCents: 5000,
        status: 'CONFIRMED',
      },
    });

    const cancelRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(cancelRes.status).toBe(400);
    expect(cancelRes.body.error.code).toBe('VALIDATION_ERROR');

    const unchangedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    const unchangedEvent = await prisma.event.findUnique({
      where: { id: startedEvent.id },
    });
    expect(unchangedBooking?.status).toBe('CONFIRMED');
    expect(unchangedEvent?.seatsAvailable).toBe(8);
  });

  it('handles concurrent cancellation requests safely and restores seats only once', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const alice = await registerUser(app, 'alice-race@cancel.test', 'Alice Race');
    const event = await createEvent(app, adminToken, 10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.booking.id as string;

    const responses = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${alice.token}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${alice.token}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${alice.token}`),
    ]);

    const successes = responses.filter((r) => r.status === 200);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(2);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(10);
  });
});
