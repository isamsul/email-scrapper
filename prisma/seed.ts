/**
 * Idempotent seed: the admin user (ADMIN_EMAIL / ADMIN_PASSWORD from the environment), the scraper
 * configuration row and the default category. Safe to run on every deploy: an existing admin keeps their
 * password unless SEED_RESET_ADMIN_PASSWORD=1.
 */
import 'dotenv/config';
import { z } from 'zod';
import { prisma } from '../src/server/db';
import { hashPassword } from '../src/server/security/password';

const seedEnv = z
  .object({
    ADMIN_EMAIL: z.email().trim().toLowerCase(),
    ADMIN_PASSWORD: z.string().min(8, 'ADMIN_PASSWORD must be at least 8 characters'),
    ADMIN_NAME: z.string().trim().min(2).default('Administrator'),
    SEED_RESET_ADMIN_PASSWORD: z.enum(['0', '1']).default('0'),
  })
  .parse(process.env);

async function seedAdmin(): Promise<void> {
  const passwordHash = await hashPassword(seedEnv.ADMIN_PASSWORD);
  const reset = seedEnv.SEED_RESET_ADMIN_PASSWORD === '1';
  await prisma.user.upsert({
    where: { email: seedEnv.ADMIN_EMAIL },
    create: { email: seedEnv.ADMIN_EMAIL, name: seedEnv.ADMIN_NAME, role: 'ADMIN', passwordHash },
    update: {
      role: 'ADMIN',
      active: true,
      ...(reset ? { passwordHash, sessionVersion: { increment: 1 } } : {}),
    },
  });
  console.log(`admin user ready: ${seedEnv.ADMIN_EMAIL}${reset ? ' (password reset)' : ''}`);
}

async function main(): Promise<void> {
  await seedAdmin();
  await prisma.scraperConfig.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  await prisma.category.upsert({
    where: { slug: 'uncategorized' },
    create: { name: 'Uncategorized', slug: 'uncategorized' },
    update: {},
  });
  console.log('scraper configuration and default category ready');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
