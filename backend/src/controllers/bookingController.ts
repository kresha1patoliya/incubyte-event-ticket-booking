import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnauthorizedError } from '../domain/errors.js';
import type { BookingService } from '../services/bookingService.js';

const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: 'Number of tickets must be a whole number' })
    .int('Number of tickets must be a whole number')
    .min(1, 'Number of tickets must be at least 1'),
});

/**
 * Express request handlers for booking and cancellation endpoints.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const eventId = String(req.params.id ?? '').trim();
      const { tickets } = bookTicketsSchema.parse(req.body);
      const booking = await this.bookingService.bookTickets(
        req.user.id,
        eventId,
        tickets,
      );

      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  };

  getMyBookings = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const bookings = await this.bookingService.getUserBookings(req.user.id);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancelBooking = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const bookingId = String(req.params.id ?? '').trim();
      const booking = await this.bookingService.cancelBooking(req.user.id, bookingId);
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  };
}
