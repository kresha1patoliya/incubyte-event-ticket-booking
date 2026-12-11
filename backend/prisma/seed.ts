import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole } from '@prisma/client';

/**
 * Seeds the initial administrator account using environment variables.
 * Never hardcodes credentials and preserves existing non-admin users.
 */
export async function seedAdmin(prisma: PrismaClient): Promise<void> {
  const adminName = process.env.ADMIN_NAME?.trim() || 'Platform Admin';
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error(
      'Missing required ADMIN_EMAIL or ADMIN_PASSWORD environment variables for admin seeding.',
    );
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      passwordHash,
      role: UserRole.ADMIN,
    },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: UserRole.ADMIN,
    },
  });
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seedAdmin(prisma);
    console.log('Admin seed completed successfully.');
  } finally {
    await prisma.$disconnect();
  }
}

const isExecutedDirectly =
  typeof process.argv[1] === 'string' &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() || '');

if (isExecutedDirectly) {
  main().catch((error) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
