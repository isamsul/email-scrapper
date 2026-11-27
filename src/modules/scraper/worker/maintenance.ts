import { prisma } from '@/server/db';
import { logger } from '@/server/logger';
import { loadSettings } from './settings';

const BATCH = 20_000;
const AUDIT_RETENTION_DAYS = 180;

/** Runs `fn` only if no other worker is doing maintenance right now (transaction-scoped advisory lock). */
async function exclusively(
  fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<number>,
): Promise<number | null> {
  return prisma.$transaction(
    async (tx) => {
      const [got] = await tx.$queryRaw<
        { ok: boolean }[]
      >`SELECT pg_try_advisory_xact_lock(hashtext('scraper_maintenance')) AS ok`;
      return got?.ok ? fn(tx) : null;
    },
    { timeout: 120_000 },
  );
}

/** Deletes cached pages older than the configured TTL in batches (0 = keep forever). Results are never touched. */
async function purgePages(ttlDays: number): Promise<number> {
  if (ttlDays <= 0) return 0;
  const cutoff = new Date(Date.now() - ttlDays * 86_400_000);
  let total = 0;
  for (;;) {
    const n = await exclusively(
      (tx) =>
        tx.$executeRaw`DELETE FROM pages WHERE key IN (SELECT key FROM pages WHERE fetched_at < ${cutoff} LIMIT ${BATCH})`,
    );
    if (n === null) return total; // another worker is on it
    total += n;
    if (n < BATCH) return total;
  }
}

/** Page-cache TTL and audit-log retention. Deletes are idempotent, so overlapping runs would be harmless anyway. */
export async function runMaintenance(): Promise<void> {
  const { pageTtlDays } = await loadSettings();
  const pages = await purgePages(pageTtlDays);
  const audit = await prisma.auditLog.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - AUDIT_RETENTION_DAYS * 86_400_000) } },
  });
  if (pages || audit.count)
    logger.info({ pages, auditRows: audit.count }, 'maintenance: old cached pages and audit rows deleted');
}
