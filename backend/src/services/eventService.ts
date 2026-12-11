import { ConflictError, ValidationError } from '../domain/errors.js';
import { centsToPrice, priceToCents } from '../domain/money.js';
import type { EventRecord } from '../domain/types.js';
import type { IEventRepository } from '../repositories/interfaces.js';

export interface PublicEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventMutationInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export function toPublicEvent(event: EventRecord): PublicEvent {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: centsToPrice(event.ticketPriceCents),
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

/**
 * Handles event domain validation, normalization, and persistence orchestration.
 */
export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(
    input: EventMutationInput,
    now: Date = new Date(),
  ): Promise<PublicEvent> {
    const normalizedCode = input.eventCode.trim().toUpperCase();
    const normalizedCategory = input.category.trim().toLowerCase();
    const normalizedName = input.name.trim();
    const normalizedVenue = input.venue.trim();

    if (input.dateTime.getTime() <= now.getTime()) {
      throw new ValidationError('Event date and time must be in the future');
    }

    const ticketPriceCents = priceToCents(input.ticketPrice);

    const existing = await this.eventRepository.findByEventCode(normalizedCode);
    if (existing) {
      throw new ConflictError('An event with this event code already exists');
    }

    const created = await this.eventRepository.create({
      eventCode: normalizedCode,
      name: normalizedName,
      venue: normalizedVenue,
      category: normalizedCategory,
      dateTime: input.dateTime,
      ticketPriceCents,
      seatsAvailable: input.seatsAvailable,
    });

    return toPublicEvent(created);
  }
}
