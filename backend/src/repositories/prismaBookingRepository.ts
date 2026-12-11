import type {
  Booking as PrismaBooking,
  BookingStatus as PrismaBookingStatus,
  Event as PrismaEvent,
  PrismaClient,
} from '@prisma/client';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../domain/errors.js';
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

  async findById(id: string): Promise<BookingWithEvent | null> {
    const record = await this.prisma.booking.findUnique({
      where: { id },
      include: { event: true },
    });
    return record ? toBookingWithEvent(record) : null;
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

  async cancelBookingAtomic(params: {
    bookingId: string;
    userId: string;
    now: Date;
  }): Promise<BookingWithEvent> {
    return runWithSqliteRetry(() =>
      this.prisma.$transaction(async (tx) => {
        // Atomic conditional status transition ensures concurrent cancels cannot restore seats twice.
        const updated = await tx.booking.updateMany({
          where: {
            id: params.bookingId,
            userId: params.userId,
            status: 'CONFIRMED',
          },
          data: {
            status: 'CANCELLED',
          },
        });

        if (updated.count === 0) {
          const existing = await tx.booking.findUnique({
            where: { id: params.bookingId },
          });

          if (!existing) {
            throw new NotFoundError('Booking not found');
          }
          if (existing.userId !== params.userId) {
            throw new ForbiddenError('You can only cancel your own bookings');
          }
          throw new ConflictError('Booking has already been cancelled');
        }

        const cancelledBooking = await tx.booking.findUnique({
          where: { id: params.bookingId },
          include: { event: true },
        });
        if (!cancelledBooking) {
          throw new NotFoundError('Booking not found');
        }

        if (cancelledBooking.event.dateTime.getTime() <= params.now.getTime()) {
          throw new ValidationError('Cannot cancel a booking after the event has started');
        }

        const updatedEvent = await tx.event.update({
          where: { id: cancelledBooking.eventId },
          data: {
            seatsAvailable: { increment: cancelledBooking.tickets },
          },
        });

        return toBookingWithEvent({
          ...cancelledBooking,
          event: updatedEvent,
        });
      }),
    );
  }
}
