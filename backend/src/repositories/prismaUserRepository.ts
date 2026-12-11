import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError } from '../domain/errors.js';
import type { UserRecord } from '../domain/types.js';
import type { CreateUserInput, IUserRepository } from './interfaces.js';

/**
 * Prisma-backed implementation of IUserRepository for persistent user storage.
 */
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    try {
      return await this.prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash: input.passwordHash,
          role: input.role ?? 'USER',
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictError('An account with this email already exists');
      }
      throw error;
    }
  }
}
