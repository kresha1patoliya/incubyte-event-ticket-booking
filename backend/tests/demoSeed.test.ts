import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { DEMO_EVENTS, seedDemoEvents } from '../prisma/seedDemoEvents.js';
import { resetTestDatabase, setupTestDatabase } from './helpers/testDb.js';

describe('Demo Events Seed Script (Idempotent)', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = setupTestDatabase();
  }, 30000);

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('inserts all 12 fictional demo events with unique event codes, future dates, and INR paise pricing', async () => {
    const result = await seedDemoEvents(prisma);

    expect(DEMO_EVENTS).toHaveLength(12);
    expect(result).toEqual({ inserted: 12, skipped: 0, totalDemoEvents: 12 });

    const events = await prisma.event.findMany({ orderBy: { dateTime: 'asc' } });
    expect(events).toHaveLength(12);

    const codes = new Set(events.map((event) => event.eventCode));
    expect(codes.size).toBe(12);

    const startupSummit = events.find((e) => e.name === 'Gujarat Startup Summit');
    expect(startupSummit).toBeDefined();
    expect(startupSummit?.category).toBe('conference');
    expect(startupSummit?.venue).toBe('Gandhinagar');
    expect(startupSummit?.ticketPriceCents).toBe(79900);
    expect(startupSummit?.seatsAvailable).toBe(150);

    const leadershipSummit = events.find((e) => e.name === 'Business Leadership Summit');
    expect(leadershipSummit?.ticketPriceCents).toBe(149900);
    expect(leadershipSummit?.seatsAvailable).toBe(180);

    for (const event of events) {
      expect(event.dateTime.getTime()).toBeGreaterThan(Date.now());
      expect(event.eventCode).toBe(event.eventCode.toUpperCase());
      expect(event.category).toBe(event.category.toLowerCase());
    }
  });

  it('preserves existing events and avoids duplicating or overwriting records when re-run', async () => {
    await prisma.event.create({
      data: {
        eventCode: 'EVT-EXISTING',
        name: 'Software Craft Summit',
        venue: 'Gandhinagar Convention Center',
        category: 'conference',
        dateTime: new Date('2027-05-15T10:00:00+05:30'),
        ticketPriceCents: 4999,
        seatsAvailable: 98,
      },
    });

    const firstRun = await seedDemoEvents(prisma);
    expect(firstRun).toEqual({ inserted: 12, skipped: 0, totalDemoEvents: 12 });

    // Simulate seat reduction after a user booking on a seeded event
    const demoMusic = await prisma.event.findFirstOrThrow({
      where: { name: 'Ahmedabad Music Festival' },
    });
    await prisma.event.update({
      where: { id: demoMusic.id },
      data: { seatsAvailable: 210 },
    });

    const secondRun = await seedDemoEvents(prisma);
    expect(secondRun).toEqual({ inserted: 0, skipped: 12, totalDemoEvents: 12 });

    const allEvents = await prisma.event.findMany();
    expect(allEvents).toHaveLength(13);

    const preservedMusic = await prisma.event.findUniqueOrThrow({
      where: { id: demoMusic.id },
    });
    expect(preservedMusic.seatsAvailable).toBe(210);

    const preservedExisting = await prisma.event.findUniqueOrThrow({
      where: { eventCode: 'EVT-EXISTING' },
    });
    expect(preservedExisting.seatsAvailable).toBe(98);
  });
});
