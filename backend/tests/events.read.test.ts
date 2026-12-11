import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-event-read-1234';

function addDaysUtc(days: number, hour = 18): Date {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

describe('GET /api/events and GET /api/events/search', () => {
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

  async function registerUser(app: ReturnType<typeof buildApp>): Promise<string> {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Reader User',
      email: 'reader@events.test',
      password: 'Password123!',
    });
    return res.body.token;
  }

  async function seedSampleEvents() {
    await prisma.event.createMany({
      data: [
        {
          eventCode: 'EVT-PAST',
          name: 'Past Symphony',
          venue: 'Old Theater',
          category: 'concert',
          dateTime: addDaysUtc(-3),
          ticketPriceCents: 3000,
          seatsAvailable: 20,
        },
        {
          eventCode: 'EVT-CON-1',
          name: 'Indie Rock Live',
          venue: 'Blue Note Arena',
          category: 'concert',
          dateTime: addDaysUtc(10, 19),
          ticketPriceCents: 2500,
          seatsAvailable: 100,
        },
        {
          eventCode: 'EVT-CONF-1',
          name: 'Craftsmanship Summit',
          venue: 'Ahmedabad Convention Hall',
          category: 'conference',
          dateTime: addDaysUtc(5, 10),
          ticketPriceCents: 5000,
          seatsAvailable: 200,
        },
        {
          eventCode: 'EVT-SPT-1',
          name: 'City Championship Final',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: addDaysUtc(20, 16),
          ticketPriceCents: 7550,
          seatsAvailable: 500,
        },
      ],
    });
  }

  it('requires authentication on GET /api/events and GET /api/events/search (401)', async () => {
    const app = buildApp();

    const listRes = await request(app).get('/api/events');
    expect(listRes.status).toBe(401);

    const searchRes = await request(app).get('/api/events/search?name=Rock');
    expect(searchRes.status).toBe(401);
  });

  it('returns an empty list when there are no upcoming events', async () => {
    const app = buildApp();
    const token = await registerUser(app);

    const response = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ events: [] });
  });

  it('retrieves only upcoming events sorted chronologically by dateTime', async () => {
    const app = buildApp();
    const token = await registerUser(app);
    await seedSampleEvents();

    const response = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(3);
    expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-CONF-1',
      'EVT-CON-1',
      'EVT-SPT-1',
    ]);
    expect(response.body.events[0].ticketPrice).toBe(50);
    expect(response.body.events[2].ticketPrice).toBe(75.5);
  });

  it('searches events case-insensitively by name, venue, and category', async () => {
    const app = buildApp();
    const token = await registerUser(app);
    await seedSampleEvents();

    const byName = await request(app)
      .get('/api/events/search?name=ROCK')
      .set('Authorization', `Bearer ${token}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-CON-1',
    ]);

    const byVenue = await request(app)
      .get('/api/events/search?venue=convention')
      .set('Authorization', `Bearer ${token}`);
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-CONF-1',
    ]);

    const byCategory = await request(app)
      .get('/api/events/search?category=SPORTS')
      .set('Authorization', `Bearer ${token}`);
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-SPT-1',
    ]);
  });

  it('applies inclusive date range and price range filters and excludes past events', async () => {
    const app = buildApp();
    const token = await registerUser(app);
    await seedSampleEvents();

    const exactPriceBounds = await request(app)
      .get('/api/events/search?minPrice=25&maxPrice=50')
      .set('Authorization', `Bearer ${token}`);
    expect(exactPriceBounds.status).toBe(200);
    expect(
      exactPriceBounds.body.events.map((e: { eventCode: string }) => e.eventCode),
    ).toEqual(['EVT-CONF-1', 'EVT-CON-1']);

    const day10 = toDateOnly(addDaysUtc(10, 19));
    const sameDayRange = await request(app)
      .get(`/api/events/search?startDate=${day10}&endDate=${day10}`)
      .set('Authorization', `Bearer ${token}`);
    expect(sameDayRange.status).toBe(200);
    expect(
      sameDayRange.body.events.map((e: { eventCode: string }) => e.eventCode),
    ).toEqual(['EVT-CON-1']);

    const pastOnlyRange = await request(app)
      .get(`/api/events/search?startDate=${toDateOnly(addDaysUtc(-10))}&endDate=${toDateOnly(addDaysUtc(-1))}`)
      .set('Authorization', `Bearer ${token}`);
    expect(pastOnlyRange.status).toBe(200);
    expect(pastOnlyRange.body.events).toEqual([]);
  });

  it('supports combined multiple filters and returns empty list when nothing matches', async () => {
    const app = buildApp();
    const token = await registerUser(app);
    await seedSampleEvents();

    const combined = await request(app)
      .get('/api/events/search')
      .query({
        name: 'Summit',
        venue: 'Ahmedabad',
        category: 'conference',
        minPrice: '40',
        maxPrice: '60',
        startDate: toDateOnly(addDaysUtc(4)),
        endDate: toDateOnly(addDaysUtc(6)),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(combined.status).toBe(200);
    expect(combined.body.events).toHaveLength(1);
    expect(combined.body.events[0].eventCode).toBe('EVT-CONF-1');

    const noMatches = await request(app)
      .get('/api/events/search?name=NonexistentFestival')
      .set('Authorization', `Bearer ${token}`);
    expect(noMatches.status).toBe(200);
    expect(noMatches.body).toEqual({ events: [] });
  });

  it('rejects invalid and inverted filter ranges with 400 Bad Request', async () => {
    const app = buildApp();
    const token = await registerUser(app);

    const invertedPrice = await request(app)
      .get('/api/events/search?minPrice=100&maxPrice=50')
      .set('Authorization', `Bearer ${token}`);
    expect(invertedPrice.status).toBe(400);
    expect(invertedPrice.body.error.code).toBe('VALIDATION_ERROR');

    const invertedDates = await request(app)
      .get('/api/events/search?startDate=2027-08-10&endDate=2027-08-01')
      .set('Authorization', `Bearer ${token}`);
    expect(invertedDates.status).toBe(400);

    const negativePrice = await request(app)
      .get('/api/events/search?minPrice=-10')
      .set('Authorization', `Bearer ${token}`);
    expect(negativePrice.status).toBe(400);

    const badDate = await request(app)
      .get('/api/events/search?startDate=not-a-date')
      .set('Authorization', `Bearer ${token}`);
    expect(badDate.status).toBe(400);
  });
});
