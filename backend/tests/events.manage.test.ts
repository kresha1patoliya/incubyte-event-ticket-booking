import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-event-manage-1234';

function futureIso(daysAhead = 10): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo = 2): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('PUT /api/events/:id and DELETE /api/events/:id', () => {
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
    process.env.ADMIN_EMAIL = 'admin@manage.test';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin(prisma);

    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@manage.test',
      password: 'AdminPassword123!',
    });
    return res.body.token;
  }

  async function registerUser(app: ReturnType<typeof buildApp>) {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@manage.test',
      password: 'UserPassword123!',
    });
    return res.body as { token: string; user: { id: string } };
  }

  async function createSampleEvent(
    app: ReturnType<typeof buildApp>,
    adminToken: string,
    code = 'EVT-200',
  ) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: code,
        name: 'Original Event',
        venue: 'Original Venue',
        category: 'concert',
        dateTime: futureIso(12),
        ticketPrice: 40,
        seatsAvailable: 100,
      });
    return res.body.event as { id: string; eventCode: string };
  }

  it('requires authentication and ADMIN privileges for PUT and DELETE', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const { token: userToken } = await registerUser(app);
    const created = await createSampleEvent(app, adminToken);

    const unauthPut = await request(app).put(`/api/events/${created.id}`).send({});
    expect(unauthPut.status).toBe(401);

    const userPut = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'EVT-200',
        name: 'Updated',
        venue: 'Venue',
        category: 'concert',
        dateTime: futureIso(15),
        ticketPrice: 45,
        seatsAvailable: 90,
      });
    expect(userPut.status).toBe(403);

    const unauthDelete = await request(app).delete(`/api/events/${created.id}`);
    expect(unauthDelete.status).toBe(401);

    const userDelete = await request(app)
      .delete(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(userDelete.status).toBe(403);
  });

  it('updates an event by ADMIN and allows keeping its own eventCode', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const created = await createSampleEvent(app, adminToken, 'EVT-201');
    const newDate = futureIso(25);

    const updateRes = await request(app)
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: ' evt-201 ',
        name: 'Updated Event Name',
        venue: 'Updated Arena',
        category: 'Theatre',
        dateTime: newDate,
        ticketPrice: 62.5,
        seatsAvailable: 150,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.event).toEqual(
      expect.objectContaining({
        id: created.id,
        eventCode: 'EVT-201',
        name: 'Updated Event Name',
        venue: 'Updated Arena',
        category: 'theatre',
        dateTime: newDate,
        ticketPrice: 62.5,
        seatsAvailable: 150,
      }),
    );
  });

  it('rejects updating a nonexistent event (404), duplicate eventCode (409), or past date (400)', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const first = await createSampleEvent(app, adminToken, 'EVT-FIRST');
    const second = await createSampleEvent(app, adminToken, 'EVT-SECOND');

    const notFound = await request(app)
      .put('/api/events/nonexistent-event-id')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-404',
        name: 'Missing',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 20,
        seatsAvailable: 50,
      });
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('NOT_FOUND');

    const duplicateCode = await request(app)
      .put(`/api/events/${second.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: first.eventCode,
        name: 'Conflict Event',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 20,
        seatsAvailable: 50,
      });
    expect(duplicateCode.status).toBe(409);
    expect(duplicateCode.body.error.code).toBe('CONFLICT');

    const pastUpdate = await request(app)
      .put(`/api/events/${second.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SECOND',
        name: 'Past Update',
        venue: 'Hall',
        category: 'concert',
        dateTime: pastIso(1),
        ticketPrice: 20,
        seatsAvailable: 50,
      });
    expect(pastUpdate.status).toBe(400);
    expect(pastUpdate.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('deletes an event without bookings and returns 404 for nonexistent event', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const created = await createSampleEvent(app, adminToken, 'EVT-DEL');

    const deleteRes = await request(app)
      .delete(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);

    const stored = await prisma.event.findUnique({ where: { id: created.id } });
    expect(stored).toBeNull();

    const missingDelete = await request(app)
      .delete(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingDelete.status).toBe(404);
    expect(missingDelete.body.error.code).toBe('NOT_FOUND');
  });

  it('prevents deleting an event when existing bookings reference it (409 Conflict)', async () => {
    const app = buildApp();
    const adminToken = await loginAsAdmin(app);
    const { user } = await registerUser(app);
    const created = await createSampleEvent(app, adminToken, 'EVT-BOOKED');

    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: created.id,
        tickets: 2,
        totalPriceCents: 8000,
      },
    });

    const deleteRes = await request(app)
      .delete(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(409);
    expect(deleteRes.body.error.code).toBe('CONFLICT');

    const stillExists = await prisma.event.findUnique({ where: { id: created.id } });
    expect(stillExists).not.toBeNull();
  });
});
