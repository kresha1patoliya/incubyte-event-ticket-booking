import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PrismaClient } from '@prisma/client';
import { createPrismaClient } from '../../src/infrastructure/prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..', '..');

export const TEST_DATABASE_URL = 'file:./test.db';

/**
 * Applies Prisma migrations against the persistent file-backed SQLite test database
 * and returns a connected PrismaClient.
 */
export function setupTestDatabase(): PrismaClient {
  const env = {
    ...process.env,
    DATABASE_URL: TEST_DATABASE_URL,
  };

  const prismaCli = path.join(backendRoot, 'node_modules', 'prisma', 'build', 'index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: backendRoot,
    env,
    stdio: 'pipe',
  });

  return createPrismaClient(TEST_DATABASE_URL);
}

/**
 * Removes all rows between tests while keeping the schema intact.
 */
export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
