import { Router } from 'express';
import type { BookingController } from '../controllers/bookingController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import type { ITokenService } from '../services/tokenService.js';

/**
 * Builds the Express router for protected /api/bookings endpoints.
 */
export function createBookingRouter(
  bookingController: BookingController,
  tokenService: ITokenService,
): Router {
  const router = Router();

  router.use(authenticate(tokenService));
  router.get('/me', bookingController.getMyBookings);
  router.post('/:id/cancel', bookingController.cancelBooking);

  return router;
}
