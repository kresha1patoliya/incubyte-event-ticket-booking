import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-booking-create-1234';

function futureIso(daysAhead = 7): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo = 1): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('POST /api/events/:id/book', () => {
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
    process.env.ADMIN_EMAIL = 'admin@book.test';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@book.test',
      password: 'AdminPassword123!',
    });
    return res.body.token;
  }

  async function registerUser(
    app: ReturnType<typeof buildApp>,
    email = 'buyer@book.test',
    name = 'Buyer User',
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
    overrides: Partial<{
      eventCode: string;
      ticketPrice: number;
      seatsAvailable: number;
      dateTime: string;
    }> = {},
  ) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: overrides.eventCode ?? 'EVT-BOOK-1',
        name: 'Rock Concert',
        venue: 'City Arena',
        category: 'concert',
        dateTime: overrides.dateTime ?? futureIso(10),
        ticketPrice: overrides.ticketPrice ?? 19.99,
        seatsAvailable: overrides.seatsAvailable ?? 10,
      });
    return res.body.event as { id: string; seatsAvailable: number; ticketPrice: number };
  }

  it('books tickets, calculates totalPrice on backend, and decrements seatsAvailable', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const { token: userToken, user } = await registerUser(app);
    const event = await createEvent(app, adminToken, {
      ticketPrice: 19.99,
      seatsAvailable: 10,
    });

    // Even if client sends spoofed price/totalPrice, backend must compute totalPrice from DB.
    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        tickets: 3,
        ticketPrice: 1,
        totalPrice: 3,
      });

    expect(response.status).toBe(201);
    expect(response.body.booking).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        totalPrice: 59.97,
        status: 'confirmed',
        bookedAt: expect.any(String),
      }),
    );
    expect(response.body.booking.event.seatsAvailable).toBe(7);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(7);
  });

  it('preserves historical booking totalPrice when admin later updates event ticketPrice', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const { token: userToken } = await registerUser(app);
    const event = await createEvent(app, adminToken, {
      eventCode: 'EVT-SNAP',
      ticketPrice: 25,
      seatsAvailable: 10,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPrice).toBe(50);

    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SNAP',
        name: 'Rock Concert',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 100,
        seatsAvailable: 8,
      });

    const storedBooking = await prisma.booking.findUnique({
      where: { id: bookRes.body.booking.id },
    });
    expect(storedBooking?.totalPriceCents).toBe(5000);
  });

  it('rejects unauthenticated booking (401) and nonexistent event (404)', async () => {
    const app = buildApp();
    const { token: userToken } = await registerUser(app);

    const unauth = await request(app).post('/api/events/some-id/book').send({ tickets: 1 });
    expect(unauth.status).toBe(401);

    const missing = await request(app)
      .post('/api/events/nonexistent-id/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects invalid ticket counts (0, negative, fractional, missing) without changing seats', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const { token: userToken } = await registerUser(app);
    const event = await createEvent(app, adminToken, { seatsAvailable: 5 });

    for (const payload of [{}, { tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.seatsAvailable).toBe(5);
  });

  it('rejects booking more seats than available, booking sold-out events, and allows booking last seats', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const { token: userToken } = await registerUser(app);
    const event = await createEvent(app, adminToken, { seatsAvailable: 3 });

    const tooMany = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(tooMany.status).toBe(400);

    const afterFailed = await prisma.event.findUnique({ where: { id: event.id } });
    expect(afterFailed?.seatsAvailable).toBe(3);

    const exactRemaining = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(exactRemaining.status).toBe(201);
    expect(exactRemaining.body.booking.event.seatsAvailable).toBe(0);

    const soldOut = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(soldOut.status).toBe(400);
  });

  it('rejects booking a past event (400) without modifying seats', async () => {
    const app = buildApp();
    const { token: userToken } = await registerUser(app);
    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-PAST-BOOK',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: new Date(pastIso(1)),
        ticketPriceCents: 3000,
        seatsAvailable: 15,
      },
    });

    const res = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    const unchanged = await prisma.event.findUnique({ where: { id: pastEvent.id } });
    expect(unchanged?.seatsAvailable).toBe(15);
    expect(await prisma.booking.count({ where: { eventId: pastEvent.id } })).toBe(0);
  });

  it('prevents overselling when concurrent booking requests compete for the last seats', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const event = await createEvent(app, adminToken, {
      eventCode: 'EVT-RACE',
      seatsAvailable: 2,
      ticketPrice: 50,
    });

    const buyers = await Promise.all([
      registerUser(app, 'race1@book.test', 'Race 1'),
      registerUser(app, 'race2@book.test', 'Race 2'),
      registerUser(app, 'race3@book.test', 'Race 3'),
      registerUser(app, 'race4@book.test', 'Race 4'),
      registerUser(app, 'race5@book.test', 'Race 5'),
    ]);

    const responses = await Promise.all(
      buyers.map((buyer) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${buyer.token}`)
          .send({ tickets: 1 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const failures = responses.filter((r) => r.status === 400);

    expect(successes).toHaveLength(2);
    expect(failures).toHaveLength(3);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(0);

    const bookingCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingCount).toBe(2);
  });
});
