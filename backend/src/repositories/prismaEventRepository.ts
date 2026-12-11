import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError } from '../domain/errors.js';
import type { EventRecord } from '../domain/types.js';
import type {
  CreateEventInput,
  EventSearchFilters,
  IEventRepository,
  UpdateEventInput,
} from './interfaces.js';

/**
 * Prisma-backed implementation of IEventRepository for persistent event storage.
 */
export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  async findByEventCode(eventCode: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { eventCode } });
  }

  async findUpcoming(referenceTime: Date): Promise<EventRecord[]> {
    return this.prisma.event.findMany({
      where: {
        dateTime: { gt: referenceTime },
      },
      orderBy: { dateTime: 'asc' },
    });
  }

  async search(filters: EventSearchFilters): Promise<EventRecord[]> {
    const referenceTime = filters.referenceTime ?? new Date();

    const dateTimeWhere: Prisma.DateTimeFilter = {
      gt: referenceTime,
      ...(filters.startDate ? { gte: filters.startDate } : {}),
      ...(filters.endDate ? { lte: filters.endDate } : {}),
    };

    const priceWhere: Prisma.IntFilter | undefined =
      filters.minPriceCents !== undefined || filters.maxPriceCents !== undefined
        ? {
            ...(filters.minPriceCents !== undefined
              ? { gte: filters.minPriceCents }
              : {}),
            ...(filters.maxPriceCents !== undefined
              ? { lte: filters.maxPriceCents }
              : {}),
          }
        : undefined;

    const candidates = await this.prisma.event.findMany({
      where: {
        dateTime: dateTimeWhere,
        ...(priceWhere ? { ticketPriceCents: priceWhere } : {}),
        ...(filters.category ? { category: filters.category } : {}),
      },
      orderBy: { dateTime: 'asc' },
    });

    const nameFilter = filters.name?.toLowerCase();
    const venueFilter = filters.venue?.toLowerCase();

    return candidates.filter((event) => {
      if (nameFilter && !event.name.toLowerCase().includes(nameFilter)) {
        return false;
      }
      if (venueFilter && !event.venue.toLowerCase().includes(venueFilter)) {
        return false;
      }
      return true;
    });
  }

  async create(input: CreateEventInput): Promise<EventRecord> {
    try {
      return await this.prisma.event.create({
        data: {
          eventCode: input.eventCode,
          name: input.name,
          venue: input.venue,
          category: input.category,
          dateTime: input.dateTime,
          ticketPriceCents: input.ticketPriceCents,
          seatsAvailable: input.seatsAvailable,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictError('An event with this event code already exists');
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateEventInput): Promise<EventRecord> {
    try {
      return await this.prisma.event.update({
        where: { id },
        data: {
          eventCode: input.eventCode,
          name: input.name,
          venue: input.venue,
          category: input.category,
          dateTime: input.dateTime,
          ticketPriceCents: input.ticketPriceCents,
          seatsAvailable: input.seatsAvailable,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Event not found');
        }
        if (error.code === 'P2002') {
          throw new ConflictError('An event with this event code already exists');
        }
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    const bookingCount = await this.prisma.booking.count({
      where: { eventId: id },
    });
    if (bookingCount > 0) {
      throw new ConflictError('Cannot delete an event with existing bookings');
    }

    try {
      await this.prisma.event.delete({ where: { id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Event not found');
        }
        if (error.code === 'P2003') {
          throw new ConflictError('Cannot delete an event with existing bookings');
        }
      }
      throw error;
    }
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    try {
      return await this.prisma.event.update({
        where: { id },
        data: {
          seatsAvailable: { increment: seats },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundError('Event not found');
      }
      throw error;
    }
  }
}
