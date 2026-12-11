import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';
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

export interface EventSearchQuery {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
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

  async listUpcomingEvents(now: Date = new Date()): Promise<PublicEvent[]> {
    const events = await this.eventRepository.findUpcoming(now);
    return events.map(toPublicEvent);
  }

  async searchEvents(
    query: EventSearchQuery,
    now: Date = new Date(),
  ): Promise<PublicEvent[]> {
    if (
      query.startDate &&
      query.endDate &&
      query.startDate.getTime() > query.endDate.getTime()
    ) {
      throw new ValidationError('startDate cannot be after endDate');
    }

    const minPriceCents =
      query.minPrice !== undefined ? priceToCents(query.minPrice) : undefined;
    const maxPriceCents =
      query.maxPrice !== undefined ? priceToCents(query.maxPrice) : undefined;

    if (
      minPriceCents !== undefined &&
      maxPriceCents !== undefined &&
      minPriceCents > maxPriceCents
    ) {
      throw new ValidationError('minPrice cannot be greater than maxPrice');
    }

    const events = await this.eventRepository.search({
      name: query.name?.trim() || undefined,
      venue: query.venue?.trim() || undefined,
      category: query.category?.trim().toLowerCase() || undefined,
      startDate: query.startDate,
      endDate: query.endDate,
      minPriceCents,
      maxPriceCents,
      referenceTime: now,
    });

    return events.map(toPublicEvent);
  }

  async updateEvent(
    id: string,
    input: EventMutationInput,
    now: Date = new Date(),
  ): Promise<PublicEvent> {
    const existingEvent = await this.eventRepository.findById(id);
    if (!existingEvent) {
      throw new NotFoundError('Event not found');
    }

    const normalizedCode = input.eventCode.trim().toUpperCase();
    const normalizedCategory = input.category.trim().toLowerCase();
    const normalizedName = input.name.trim();
    const normalizedVenue = input.venue.trim();

    if (input.dateTime.getTime() <= now.getTime()) {
      throw new ValidationError('Event date and time must be in the future');
    }

    const ticketPriceCents = priceToCents(input.ticketPrice);

    const codeOwner = await this.eventRepository.findByEventCode(normalizedCode);
    if (codeOwner && codeOwner.id !== id) {
      throw new ConflictError('An event with this event code already exists');
    }

    const updated = await this.eventRepository.update(id, {
      eventCode: normalizedCode,
      name: normalizedName,
      venue: normalizedVenue,
      category: normalizedCategory,
      dateTime: input.dateTime,
      ticketPriceCents,
      seatsAvailable: input.seatsAvailable,
    });

    return toPublicEvent(updated);
  }

  async deleteEvent(id: string): Promise<void> {
    const existingEvent = await this.eventRepository.findById(id);
    if (!existingEvent) {
      throw new NotFoundError('Event not found');
    }

    await this.eventRepository.delete(id);
  }
}
