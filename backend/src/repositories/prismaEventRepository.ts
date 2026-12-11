import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError } from '../domain/errors.js';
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

  async findUpcoming(_referenceTime: Date): Promise<EventRecord[]> {
    throw new Error('Not implemented yet');
  }

  async search(_filters: EventSearchFilters): Promise<EventRecord[]> {
    throw new Error('Not implemented yet');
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

  async update(_id: string, _input: UpdateEventInput): Promise<EventRecord> {
    throw new Error('Not implemented yet');
  }

  async delete(_id: string): Promise<void> {
    throw new Error('Not implemented yet');
  }

  async addSeats(_id: string, _seats: number): Promise<EventRecord> {
    throw new Error('Not implemented yet');
  }
}
