import 'server-only';
import { prisma } from '@/server/db';

export interface HealthReport {
  status: 'ok' | 'degraded' | 'down';
  db: { ok: boolean; latencyMs: number | null };
  workers: number; // worker processes connected to the database (their LISTEN connections)
  queue: { queued: number; running: number };
  uptimeSec: number;
  version: string;
}

export const healthService = {
  async report(): Promise<HealthReport> {
    const t0 = Date.now();
    try {
      const [workers] = await prisma.$queryRaw<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE application_name LIKE 'worker:%'`;
      const latencyMs = Date.now() - t0;
      const jobs = await prisma.scrapeJob.groupBy({
        by: ['status'],
        where: { status: { in: ['QUEUED', 'RUNNING'] } },
        _count: { _all: true },
      });
      const count = (s: string) => jobs.find((j) => j.status === s)?._count._all ?? 0;
      const n = workers?.n ?? 0;
      return {
        status: n > 0 ? 'ok' : 'degraded',
        db: { ok: true, latencyMs },
        workers: n,
        queue: { queued: count('QUEUED'), running: count('RUNNING') },
        uptimeSec: Math.round(process.uptime()),
        version: process.env.APP_VERSION ?? '1.0.0',
      };
    } catch {
      return {
        status: 'down',
        db: { ok: false, latencyMs: null },
        workers: 0,
        queue: { queued: 0, running: 0 },
        uptimeSec: Math.round(process.uptime()),
        version: process.env.APP_VERSION ?? '1.0.0',
      };
    }
  },
};
