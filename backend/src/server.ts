import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createPrismaClient } from './infrastructure/prisma.js';

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);
const app = createApp({ prisma, corsOrigin: env.CORS_ORIGIN });

const server = app.listen(env.PORT, () => {
  console.log(`Server listening on http://localhost:${env.PORT}`);
});

async function shutdown(): Promise<void> {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
