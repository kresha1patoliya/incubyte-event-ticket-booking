import { Router } from 'express';
import type { BookingController } from '../controllers/bookingController.js';
import type { EventController } from '../controllers/eventController.js';
import { authenticate, requireRole } from '../middlewares/authMiddleware.js';
import type { ITokenService } from '../services/tokenService.js';

/**
 * Builds the Express router for protected /api/events endpoints.
 */
export function createEventRouter(
  eventController: EventController,
  bookingController: BookingController,
  tokenService: ITokenService,
): Router {
  const router = Router();

  router.use(authenticate(tokenService));
  router.get('/', eventController.listUpcoming);
  router.get('/search', eventController.search);
  router.post('/', requireRole('ADMIN'), eventController.create);
  router.put('/:id', requireRole('ADMIN'), eventController.update);
  router.delete('/:id', requireRole('ADMIN'), eventController.remove);
  router.post('/:id/add-seats', requireRole('ADMIN'), eventController.addSeats);
  router.post('/:id/book', bookingController.book);

  return router;
}
