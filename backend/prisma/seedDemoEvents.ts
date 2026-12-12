import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { priceToCents } from '../src/domain/money.js';

export interface DemoEventSeed {
  eventCode: string;
  name: string;
  category: string;
  venue: string;
  dateTimeIso: string;
  ticketPriceInr: number;
  seatsAvailable: number;
}

export interface DemoSeedSummary {
  inserted: number;
  skipped: number;
  totalDemoEvents: number;
}

/**
 * Fictional demonstration showcase events (never real advertised events).
 * Prices are denominated in INR and stored as integer paise minor units.
 */
export const DEMO_EVENTS: readonly DemoEventSeed[] = [
  {
    eventCode: 'DEMO-MUS-01',
    name: 'Ahmedabad Music Festival',
    category: 'music',
    venue: 'Riverfront, Ahmedabad',
    dateTimeIso: '2027-01-10T18:30:00+05:30',
    ticketPriceInr: 499,
    seatsAvailable: 250,
  },
  {
    eventCode: 'DEMO-CON-01',
    name: 'Gujarat Startup Summit',
    category: 'conference',
    venue: 'Gandhinagar',
    dateTimeIso: '2027-01-17T10:00:00+05:30',
    ticketPriceInr: 799,
    seatsAvailable: 150,
  },
  {
    eventCode: 'DEMO-COM-01',
    name: 'Stand-Up Comedy Night',
    category: 'comedy',
    venue: 'Prahladnagar, Ahmedabad',
    dateTimeIso: '2027-01-23T20:00:00+05:30',
    ticketPriceInr: 299,
    seatsAvailable: 100,
  },
  {
    eventCode: 'DEMO-SPT-01',
    name: 'Cricket Fan Fest',
    category: 'sports',
    venue: 'Motera, Ahmedabad',
    dateTimeIso: '2027-01-30T16:00:00+05:30',
    ticketPriceInr: 599,
    seatsAvailable: 300,
  },
  {
    eventCode: 'DEMO-WRK-01',
    name: 'UI/UX Design Masterclass',
    category: 'workshop',
    venue: 'Thaltej, Ahmedabad',
    dateTimeIso: '2027-02-07T10:30:00+05:30',
    ticketPriceInr: 999,
    seatsAvailable: 60,
  },
  {
    eventCode: 'DEMO-FST-01',
    name: 'Food & Culture Festival',
    category: 'festival',
    venue: 'Sabarmati Riverfront',
    dateTimeIso: '2027-02-14T12:00:00+05:30',
    ticketPriceInr: 199,
    seatsAvailable: 500,
  },
  {
    eventCode: 'DEMO-TCH-01',
    name: 'AI & Technology Meetup',
    category: 'technology',
    venue: 'GIFT City',
    dateTimeIso: '2027-02-21T11:00:00+05:30',
    ticketPriceInr: 399,
    seatsAvailable: 120,
  },
  {
    eventCode: 'DEMO-MUS-02',
    name: 'Bollywood Musical Evening',
    category: 'music',
    venue: 'Bodakdev, Ahmedabad',
    dateTimeIso: '2027-02-28T19:30:00+05:30',
    ticketPriceInr: 699,
    seatsAvailable: 200,
  },
  {
    eventCode: 'DEMO-THR-01',
    name: 'Gujarati Theatre Night',
    category: 'theatre',
    venue: 'Paldi, Ahmedabad',
    dateTimeIso: '2027-03-06T19:00:00+05:30',
    ticketPriceInr: 349,
    seatsAvailable: 150,
  },
  {
    eventCode: 'DEMO-WRK-02',
    name: 'Photography Workshop',
    category: 'workshop',
    venue: 'Science City, Ahmedabad',
    dateTimeIso: '2027-03-14T09:30:00+05:30',
    ticketPriceInr: 899,
    seatsAvailable: 50,
  },
  {
    eventCode: 'DEMO-CON-02',
    name: 'Business Leadership Summit',
    category: 'conference',
    venue: 'SG Highway, Ahmedabad',
    dateTimeIso: '2027-03-21T09:30:00+05:30',
    ticketPriceInr: 1499,
    seatsAvailable: 180,
  },
  {
    eventCode: 'DEMO-FST-02',
    name: 'Weekend Garba Carnival',
    category: 'festival',
    venue: 'Bopal, Ahmedabad',
    dateTimeIso: '2027-03-28T19:00:00+05:30',
    ticketPriceInr: 399,
    seatsAvailable: 400,
  },
];

/**
 * Idempotently seeds fictional demonstration events into SQLite.
 * Preserves existing events and bookings without deleting, overwriting, or duplicating.
 */
export async function seedDemoEvents(prisma: PrismaClient): Promise<DemoSeedSummary> {
  let inserted = 0;
  let skipped = 0;

  for (const item of DEMO_EVENTS) {
    const normalizedCode = item.eventCode.trim().toUpperCase();
    const existing = await prisma.event.findUnique({
      where: { eventCode: normalizedCode },
      select: { id: true },
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.event.create({
      data: {
        eventCode: normalizedCode,
        name: item.name.trim(),
        category: item.category.trim().toLowerCase(),
        venue: item.venue.trim(),
        dateTime: new Date(item.dateTimeIso),
        ticketPriceCents: priceToCents(item.ticketPriceInr),
        seatsAvailable: item.seatsAvailable,
      },
    });
    inserted += 1;
  }

  return {
    inserted,
    skipped,
    totalDemoEvents: DEMO_EVENTS.length,
  };
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const summary = await seedDemoEvents(prisma);
    console.log(
      `Demo showcase events seed complete: ${summary.inserted} inserted, ${summary.skipped} skipped (preserved existing).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isExecutedDirectly =
  typeof process.argv[1] === 'string' &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() || '');

if (isExecutedDirectly) {
  main().catch((error) => {
    console.error(
      'Demo events seed failed:',
      error instanceof Error ? error.message : error,
    );
    process.exit(1);
  });
}
