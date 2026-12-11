import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { EventService } from '../services/eventService.js';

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
}
