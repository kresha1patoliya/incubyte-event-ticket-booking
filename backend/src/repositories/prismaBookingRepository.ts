import type {
  Booking as PrismaBooking,
  BookingStatus as PrismaBookingStatus,
  Event as PrismaEvent,
  PrismaClient,
} from '@prisma/client';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import type { BookingStatus } from '../domain/types.js';
import { runWithSqliteRetry } from '../infrastructure/sqliteTransaction.js';
import type { BookingWithEvent, IBookingRepository } from './interfaces.js';

function mapStatus(status: PrismaBookingStatus): BookingStatus {
  return status === 'CANCELLED' ? 'cancelled' : 'confirmed';
}

function toBookingWithEvent(
  record: PrismaBooking & { event: PrismaEvent },
): BookingWithEvent {
  return {
    id: record.id,
    userId: record.userId,
    eventId: record.eventId,
    tickets: record.tickets,
    totalPriceCents: record.totalPriceCents,
    bookedAt: record.bookedAt,
    status: mapStatus(record.status),
    event: record.event,
  };
}

/**
 * Prisma-backed repository handling atomic booking creation, lookup, and cancellation.
 */
export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    const records = await this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
    return records.map(toBookingWithEvent);
  }

  async findById(_id: string): Promise<BookingWithEvent | null> {
    throw new Error('Not implemented yet');
  }

  async createBookingAtomic(params: {
    userId: string;
    eventId: string;
    tickets: number;
    now: Date;
  }): Promise<BookingWithEvent> {
    return runWithSqliteRetry(() =>
      this.prisma.$transaction(async (tx) => {
        // Atomic conditional update acquires write lock immediately and prevents overselling.
        const updated = await tx.event.updateMany({
          where: {
            id: params.eventId,
            seatsAvailable: { gte: params.tickets },
            dateTime: { gt: params.now },
          },
          data: {
            seatsAvailable: { decrement: params.tickets },
          },
        });

        if (updated.count === 0) {
          const event = await tx.event.findUnique({
            where: { id: params.eventId },
          });

          if (!event) {
            throw new NotFoundError('Event not found');
          }
          if (event.dateTime.getTime() <= params.now.getTime()) {
            throw new ValidationError('Cannot book tickets for a past event');
          }
          throw new ValidationError('Insufficient seats available');
        }

        const event = await tx.event.findUnique({
          where: { id: params.eventId },
        });
        if (!event) {
          throw new NotFoundError('Event not found');
        }

        const created = await tx.booking.create({
          data: {
            userId: params.userId,
            eventId: params.eventId,
            tickets: params.tickets,
            totalPriceCents: event.ticketPriceCents * params.tickets,
            bookedAt: params.now,
            status: 'CONFIRMED',
          },
          include: {
            event: true,
          },
        });

        return toBookingWithEvent(created);
      }),
    );
  }

  async cancelBookingAtomic(_params: {
    bookingId: string;
    userId: string;
    now: Date;
  }): Promise<BookingWithEvent> {
    throw new Error('Not implemented yet');
  }
}
