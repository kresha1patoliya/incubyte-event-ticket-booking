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

  private requireUserId(req: Request): string {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    return req.user.id;
  }

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = this.requireUserId(req);
      const eventId = String(req.params.id ?? '').trim();
      const { tickets } = bookTicketsSchema.parse(req.body);
      const booking = await this.bookingService.bookTickets(
        userId,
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
      const userId = this.requireUserId(req);
      const bookings = await this.bookingService.getUserBookings(userId);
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
      const userId = this.requireUserId(req);
      const bookingId = String(req.params.id ?? '').trim();
      const booking = await this.bookingService.cancelBooking(userId, bookingId);
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  };
}
