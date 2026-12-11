import jwt, { type SignOptions } from 'jsonwebtoken';
import { UnauthorizedError } from '../domain/errors.js';
import type { AuthenticatedUser } from '../domain/types.js';

export interface ITokenService {
  sign(payload: AuthenticatedUser): string;
  verify(token: string): AuthenticatedUser;
}

/**
 * Signs and verifies JWT access tokens using environment-configured secret and TTL.
 */
export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string = '24h',
  ) {}

  sign(payload: AuthenticatedUser): string {
    return jwt.sign(
      {
        email: payload.email,
        role: payload.role,
      },
      this.secret,
      {
        subject: payload.id,
        expiresIn: this.expiresIn as SignOptions['expiresIn'],
      },
    );
  }

  verify(token: string): AuthenticatedUser {
    try {
      const decoded = jwt.verify(token, this.secret);
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'string' ||
        typeof decoded.email !== 'string' ||
        (decoded.role !== 'USER' && decoded.role !== 'ADMIN')
      ) {
        throw new UnauthorizedError('Invalid authentication token');
      }

      return {
        id: decoded.sub,
        email: decoded.email,
        role: decoded.role,
      };
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Authentication token has expired');
      }
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Invalid authentication token');
    }
  }
}
