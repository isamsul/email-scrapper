import type { JobKind, JobStatus } from '@/generated/prisma/enums';
import { prisma, type Prisma } from '@/server/db';

export interface ClaimedJob {
  id: number;
  listId: number;
  kind: JobKind;
  attempts: number;
  maxAttempts: number;
  options: Prisma.JsonValue;
  createdAt: Date;
}

interface ClaimRow {
  id: number;
  list_id: number;
  kind: JobKind;
  attempts: number;
  max_attempts: number;
  options: Prisma.JsonValue;
  created_at: Date;
}

/** A job that stopped heartbeating is presumed dead after this long and handed to another worker. */
export const STALE_AFTER_SEC = 120;

/**
 * The worker's side of the queue (raw SQL: row locks and conditional updates Prisma's API cannot express).
 * Every update is guarded by `locked_by`, so a worker that lost its job (reaped, cancelled) can't overwrite it.
 */
export const queueRepository = {
  /** Takes the best runnable job, or null. Two workers never get the same one (SKIP LOCKED). */
  async claim(workerId: string): Promise<ClaimedJob | null> {
    const rows = await prisma.$queryRaw<ClaimRow[]>`
      UPDATE scrape_jobs SET status = 'RUNNING', locked_by = ${workerId}, heartbeat_at = now(),
        started_at = COALESCE(started_at, now()), attempts = attempts + 1, error = NULL
      WHERE id = (
        SELECT id FROM scrape_jobs WHERE status = 'QUEUED' AND run_at <= now()
        ORDER BY priority DESC, run_at, created_at FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id, list_id, kind, attempts, max_attempts, options, created_at`;
    const r = rows[0];
    if (!r) return null;
    await prisma.list.update({ where: { id: r.list_id }, data: { status: 'RUNNING' } });
    return {
      id: r.id,
      listId: r.list_id,
      kind: r.kind,
      attempts: r.attempts,
      maxAttempts: r.max_attempts,
      options: r.options,
      createdAt: r.created_at,
    };
  },

  /** Keeps the job alive; false when this worker no longer owns it (cancelled or reaped). */
  async heartbeat(jobId: number, workerId: string): Promise<boolean> {
    const n = await prisma.$executeRaw`UPDATE scrape_jobs SET heartbeat_at = now()
      WHERE id = ${jobId} AND locked_by = ${workerId} AND status = 'RUNNING'`;
    return n > 0;
  },

  /**
   * Records how far a job is. A finished site also starts the attempt count over: attempts only count stops that got
   * nothing done, so a list of thousands of sites survives any number of worker restarts.
   */
  async progress(
    jobId: number,
    workerId: string,
    p: { sitesTotal: number; sitesDone: number; emailsFound: number },
    siteFinished = false,
  ): Promise<void> {
    await prisma.$executeRaw`UPDATE scrape_jobs SET sites_total = ${p.sitesTotal}, sites_done = ${p.sitesDone}, emails_found = ${p.emailsFound},
      attempts = CASE WHEN ${siteFinished} THEN LEAST(attempts, 1) ELSE attempts END,
      heartbeat_at = now() WHERE id = ${jobId} AND locked_by = ${workerId} AND status = 'RUNNING'`;
  },

  async complete(jobId: number, workerId: string, summary: Prisma.InputJsonValue): Promise<boolean> {
    const n =
      await prisma.$executeRaw`UPDATE scrape_jobs SET status = 'COMPLETED', finished_at = now(), locked_by = NULL,
      summary = ${JSON.stringify(summary)}::jsonb WHERE id = ${jobId} AND locked_by = ${workerId} AND status = 'RUNNING'`;
    return n > 0;
  },

  /** A failed attempt: queued again with exponential backoff (1, 4, 16, 64 min) until maxAttempts, then FAILED. */
  async fail(jobId: number, workerId: string, error: string): Promise<JobStatus | null> {
    const rows = await prisma.$queryRaw<{ status: JobStatus }[]>`
      UPDATE scrape_jobs SET locked_by = NULL, error = ${error.slice(0, 2000)},
        status = CASE WHEN attempts >= max_attempts THEN 'FAILED'::"JobStatus" ELSE 'QUEUED'::"JobStatus" END,
        finished_at = CASE WHEN attempts >= max_attempts THEN now() ELSE NULL END,
        run_at = now() + make_interval(mins => power(4, attempts - 1)::int)
      WHERE id = ${jobId} AND locked_by = ${workerId} AND status = 'RUNNING' RETURNING status`;
    return rows[0]?.status ?? null;
  },

  /** Graceful shutdown: back to its place in the queue (run_at is kept), and the interrupted attempt doesn't count. */
  async release(jobId: number, workerId: string): Promise<void> {
    await prisma.$executeRaw`UPDATE scrape_jobs SET status = 'QUEUED', locked_by = NULL, attempts = GREATEST(attempts - 1, 0)
      WHERE id = ${jobId} AND locked_by = ${workerId} AND status = 'RUNNING'`;
  },

  /** Jobs whose worker died: queued again (they resume from the sites already stored) or, after maxAttempts stops without a finished site, failed. */
  reap: () =>
    prisma.$queryRaw<{ id: number; list_id: number; status: JobStatus }[]>`
      UPDATE scrape_jobs SET locked_by = NULL,
        status = CASE WHEN attempts >= max_attempts THEN 'FAILED'::"JobStatus" ELSE 'QUEUED'::"JobStatus" END,
        finished_at = CASE WHEN attempts >= max_attempts THEN now() ELSE NULL END,
        error = CASE WHEN attempts >= max_attempts
          THEN 'the worker stopped ' || attempts || ' times in a row without finishing a site'
          ELSE 'the worker stopped; the job continues from its stored sites' END
      WHERE status = 'RUNNING' AND heartbeat_at < now() - make_interval(secs => ${STALE_AFTER_SEC})
      RETURNING id, list_id, status`,

  /** Whether a job was cancelled (checked when the cancel notification may have been missed). */
  async isCancelled(jobId: number): Promise<boolean> {
    const j = await prisma.scrapeJob.findUnique({ where: { id: jobId }, select: { status: true } });
    return j?.status === 'CANCELLED';
  },

  /** The newest heartbeat of any running job, and when the worker last checked in (health page). */
  lastHeartbeat: async () =>
    (await prisma.scrapeJob.aggregate({ _max: { heartbeatAt: true } }))._max.heartbeatAt,
};
