import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-event-create-1234';

function futureIso(daysAhead = 7): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo = 2): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('POST /api/events', () => {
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
    process.env.ADMIN_EMAIL = 'admin@events.test';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@events.test',
      password: 'AdminPassword123!',
    });
    return res.body.token;
  }

  async function registerUser(app: ReturnType<typeof buildApp>): Promise<string> {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@events.test',
      password: 'UserPassword123!',
    });
    return res.body.token;
  }

  it('creates an event when requested by an ADMIN and normalizes fields', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const eventDate = futureIso(10);

    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: '  evt-101  ',
        name: '  Incubyte Craft Conference  ',
        venue: '  Ahmedabad Convention Center  ',
        category: '  Conference ',
        dateTime: eventDate,
        ticketPrice: 49.99,
        seatsAvailable: 120,
      });

    expect(response.status).toBe(201);
    expect(response.body.event).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        eventCode: 'EVT-101',
        name: 'Incubyte Craft Conference',
        venue: 'Ahmedabad Convention Center',
        category: 'conference',
        dateTime: eventDate,
        ticketPrice: 49.99,
        seatsAvailable: 120,
      }),
    );

    const stored = await prisma.event.findUnique({
      where: { eventCode: 'EVT-101' },
    });
    expect(stored).not.toBeNull();
    expect(stored?.ticketPriceCents).toBe(4999);
  });

  it('rejects unauthenticated event creation with 401 Unauthorized', async () => {
    const app = buildApp();

    const response = await request(app).post('/api/events').send({
      eventCode: 'EVT-102',
      name: 'Jazz Night',
      venue: 'Blue Note',
      category: 'concert',
      dateTime: futureIso(5),
      ticketPrice: 25,
      seatsAvailable: 50,
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects regular USER event creation with 403 Forbidden', async () => {
    const app = buildApp();
    const userToken = await registerUser(app);

    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'EVT-103',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 25,
        seatsAvailable: 50,
      });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects duplicate eventCode (including case variants) with 409 Conflict', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-DUP',
        name: 'First Event',
        venue: 'Hall A',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 20,
        seatsAvailable: 100,
      });

    const duplicateRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: ' evt-dup ',
        name: 'Second Event',
        venue: 'Hall B',
        category: 'sports',
        dateTime: futureIso(6),
        ticketPrice: 30,
        seatsAvailable: 80,
      });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.error.code).toBe('CONFLICT');
  });

  it('rejects missing or invalid fields, past dates, invalid prices, and invalid seats (400)', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);

    const missingFields = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(missingFields.status).toBe(400);
    expect(missingFields.body.error.code).toBe('VALIDATION_ERROR');

    const pastDate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-PAST',
        name: 'Old Event',
        venue: 'Hall',
        category: 'theatre',
        dateTime: pastIso(1),
        ticketPrice: 15,
        seatsAvailable: 10,
      });
    expect(pastDate.status).toBe(400);
    expect(pastDate.body.error.code).toBe('VALIDATION_ERROR');

    const negativePrice = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-PRICE1',
        name: 'Bad Price',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureIso(3),
        ticketPrice: -5,
        seatsAvailable: 10,
      });
    expect(negativePrice.status).toBe(400);

    const threeDecimalPrice = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-PRICE2',
        name: 'Bad Precision',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureIso(3),
        ticketPrice: 12.345,
        seatsAvailable: 10,
      });
    expect(threeDecimalPrice.status).toBe(400);

    const fractionalSeats = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SEATS1',
        name: 'Bad Seats',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureIso(3),
        ticketPrice: 10,
        seatsAvailable: 5.5,
      });
    expect(fractionalSeats.status).toBe(400);

    const negativeSeats = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SEATS2',
        name: 'Negative Seats',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureIso(3),
        ticketPrice: 10,
        seatsAvailable: -1,
      });
    expect(negativeSeats.status).toBe(400);
  });
});
