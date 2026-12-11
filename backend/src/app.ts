import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { PrismaClient } from '@prisma/client';
import { AuthController } from './controllers/authController.js';
import { BookingController } from './controllers/bookingController.js';
import { EventController } from './controllers/eventController.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { PrismaBookingRepository } from './repositories/prismaBookingRepository.js';
import { PrismaEventRepository } from './repositories/prismaEventRepository.js';
import { PrismaUserRepository } from './repositories/prismaUserRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { AuthService } from './services/authService.js';
import { BookingService } from './services/bookingService.js';
import { EventService } from './services/eventService.js';
import { BcryptPasswordHasher } from './services/passwordHasher.js';
import { JwtTokenService } from './services/tokenService.js';

export interface AppDependencies {
  prisma: PrismaClient;
  corsOrigin: string;
  jwtSecret: string;
  jwtExpiresIn?: string;
}

/**
 * Builds and configures the Express application instance without binding a port.
 */
export function createApp({
  prisma,
  corsOrigin,
  jwtSecret,
  jwtExpiresIn = '24h',
}: AppDependencies): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  const userRepository = new PrismaUserRepository(prisma);
  const eventRepository = new PrismaEventRepository(prisma);
  const bookingRepository = new PrismaBookingRepository(prisma);
  const passwordHasher = new BcryptPasswordHasher();
  const tokenService = new JwtTokenService(jwtSecret, jwtExpiresIn);
  const authService = new AuthService(userRepository, passwordHasher, tokenService);
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(bookingRepository);
  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);

  app.get('/api/health', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, bookingController, tokenService));
  app.use('/api/bookings', createBookingRouter(bookingController, tokenService));

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
