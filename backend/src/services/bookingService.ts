import { ValidationError } from '../domain/errors.js';
import { centsToPrice } from '../domain/money.js';
import type { BookingStatus } from '../domain/types.js';
import type { BookingWithEvent, IBookingRepository } from '../repositories/interfaces.js';
import { toPublicEvent, type PublicEvent } from './eventService.js';

export interface PublicBooking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  event: PublicEvent;
}

export function toPublicBooking(booking: BookingWithEvent): PublicBooking {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: centsToPrice(booking.totalPriceCents),
    bookedAt: booking.bookedAt,
    status: booking.status,
    event: toPublicEvent(booking.event),
  };
}

/**
 * Orchestrates ticket booking, booking history retrieval, and cancellations.
 */
export class BookingService {
  constructor(private readonly bookingRepository: IBookingRepository) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date = new Date(),
  ): Promise<PublicBooking> {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new ValidationError('Number of tickets must be a whole number of at least 1');
    }

    const booking = await this.bookingRepository.createBookingAtomic({
      userId,
      eventId,
      tickets,
      now,
    });

    return toPublicBooking(booking);
  }

  async getUserBookings(userId: string): Promise<PublicBooking[]> {
    const bookings = await this.bookingRepository.findByUserId(userId);
    return bookings.map(toPublicBooking);
  }

  async cancelBooking(
    userId: string,
    bookingId: string,
    now: Date = new Date(),
  ): Promise<PublicBooking> {
    const cancelled = await this.bookingRepository.cancelBookingAtomic({
      bookingId,
      userId,
      now,
    });
    return toPublicBooking(cancelled);
  }
}
