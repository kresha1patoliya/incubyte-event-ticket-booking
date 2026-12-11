import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { PrismaClient } from '@prisma/client';
import { AuthController } from './controllers/authController.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { PrismaUserRepository } from './repositories/prismaUserRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { AuthService } from './services/authService.js';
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
  app.use(express.json());

  const userRepository = new PrismaUserRepository(prisma);
  const passwordHasher = new BcryptPasswordHasher();
  const tokenService = new JwtTokenService(jwtSecret, jwtExpiresIn);
  const authService = new AuthService(userRepository, passwordHasher, tokenService);
  const authController = new AuthController(authService);

  app.get('/api/health', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/auth', createAuthRouter(authController));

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
