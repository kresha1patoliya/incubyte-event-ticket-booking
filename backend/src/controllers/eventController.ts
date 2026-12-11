import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { ValidationError } from '../domain/errors.js';
import type { EventService } from '../services/eventService.js';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseQueryString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseQueryDate(value: unknown, boundary: 'start' | 'end'): Date | undefined {
  const raw = parseQueryString(value);
  if (!raw) {
    return undefined;
  }

  const normalized =
    boundary === 'end' && DATE_ONLY_REGEX.test(raw)
      ? `${raw}T23:59:59.999Z`
      : raw;

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`Invalid ${boundary}Date query parameter`);
  }
  return parsed;
}

function parseQueryNumber(value: unknown, fieldName: string): number | undefined {
  const raw = parseQueryString(value);
  if (!raw) {
    return undefined;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    throw new ValidationError(`Invalid ${fieldName} query parameter`);
  }
  return parsed;
}

const eventPayloadSchema = z.object({
  eventCode: z
    .string({ error: 'Event code is required' })
    .trim()
    .min(1, 'Event code is required')
    .max(50, 'Event code must be at most 50 characters'),
  name: z
    .string({ error: 'Event name is required' })
    .trim()
    .min(1, 'Event name is required')
    .max(150, 'Event name must be at most 150 characters'),
  venue: z
    .string({ error: 'Venue is required' })
    .trim()
    .min(1, 'Venue is required')
    .max(150, 'Venue must be at most 150 characters'),
  category: z
    .string({ error: 'Category is required' })
    .trim()
    .min(1, 'Category is required')
    .max(60, 'Category must be at most 60 characters'),
  dateTime: z.coerce.date({ error: 'Valid event dateTime is required' }),
  ticketPrice: z
    .number({ error: 'Ticket price must be a number' })
    .finite('Ticket price must be a finite number')
    .min(0, 'Ticket price cannot be negative')
    .refine(
      (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
      'Ticket price cannot have more than 2 decimal places',
    ),
  seatsAvailable: z
    .number({ error: 'Seats available must be a number' })
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

const addSeatsSchema = z.object({
  seats: z
    .number({ error: 'Seats must be a whole number' })
    .int('Seats must be a whole number')
    .min(1, 'Seats to add must be at least 1'),
});

/**
 * Express request handlers for event management and discovery endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const payload = eventPayloadSchema.parse(req.body);
      const event = await this.eventService.createEvent(payload);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  };

  listUpcoming = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const events = await this.eventService.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.searchEvents({
        name: parseQueryString(req.query.name),
        venue: parseQueryString(req.query.venue),
        category: parseQueryString(req.query.category),
        startDate: parseQueryDate(req.query.startDate, 'start'),
        endDate: parseQueryDate(req.query.endDate, 'end'),
        minPrice: parseQueryNumber(req.query.minPrice, 'minPrice'),
        maxPrice: parseQueryNumber(req.query.maxPrice, 'maxPrice'),
      });
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = String(req.params.id ?? '').trim();
      const payload = eventPayloadSchema.parse(req.body);
      const event = await this.eventService.updateEvent(id, payload);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = String(req.params.id ?? '').trim();
      await this.eventService.deleteEvent(id);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = String(req.params.id ?? '').trim();
      const { seats } = addSeatsSchema.parse(req.body);
      const event = await this.eventService.addSeats(id, seats);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };
}
