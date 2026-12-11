import { PrismaClient } from '@prisma/client';

function normalizeSqliteUrl(databaseUrl: string): string {
  if (!databaseUrl.startsWith('file:') || databaseUrl.includes('connection_limit=')) {
    return databaseUrl;
  }
  const separator = databaseUrl.includes('?') ? '&' : '?';
  return `${databaseUrl}${separator}connection_limit=1`;
}

/**
 * Creates a configured PrismaClient instance.
 */
export function createPrismaClient(databaseUrl?: string): PrismaClient {
  if (databaseUrl) {
    return new PrismaClient({
      datasources: {
        db: { url: normalizeSqliteUrl(databaseUrl) },
      },
    });
  }
  return new PrismaClient();
}
