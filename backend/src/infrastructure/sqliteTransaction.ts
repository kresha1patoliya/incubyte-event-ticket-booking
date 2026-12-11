import { Prisma } from '@prisma/client';

function isTransientSqliteLockError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2034' || error.code === 'P1008')
  ) {
    return true;
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes('sqlite_busy') ||
      message.includes('database is locked') ||
      message.includes('write conflict or a deadlock') ||
      message.includes('socket timeout')
    );
  }

  return false;
}

/**
 * Retries database transactions only on transient SQLite lock contention errors.
 */
export async function runWithSqliteRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 6,
): Promise<T> {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await operation();
    } catch (error) {
      if (!isTransientSqliteLockError(error) || attempt >= maxAttempts) {
        throw error;
      }
      const delayMs = 15 * attempt + Math.floor(Math.random() * 15);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
