import 'server-only';
import { QueryBuilder } from 'query-builder-prisma';
import { prisma, type Prisma } from '@/server/db';
import { pickSort, type PageMeta } from '@/server/http/contract';
import type { JobListQuery } from './jobs.schema';
import type { JobKindValue } from './jobs.schema';

export const jobSelect = {
  id: true,
  listId: true,
  kind: true,
  status: true,
  priority: true,
  runAt: true,
  attempts: true,
  maxAttempts: true,
  sitesTotal: true,
  sitesDone: true,
  emailsFound: true,
  error: true,
  summary: true,
  startedAt: true,
  finishedAt: true,
  createdAt: true,
  list: { select: { name: true, category: { select: { name: true } } } },
} as const;

const SORTABLE = ['createdAt', 'priority', 'status', 'startedAt'] as const;

export type JobRow = Prisma.ScrapeJobGetPayload<{ select: typeof jobSelect }>;
type JobPage = { data: JobRow[]; meta: PageMeta };

export const jobsRepository = {
  /** query-builder-prisma types nested selects structurally as `unknown`; the rows are exactly JobRow. */
  list: (q: JobListQuery, ids?: number[]): Promise<JobPage> =>
    new QueryBuilder(prisma.scrapeJob)
      .filter({ status: ids ? undefined : q.status, listId: q.listId })
      .where({
        ...(q.q ? { list: { name: { contains: q.q, mode: 'insensitive' } } } : {}),
        ...(ids ? { id: { in: ids } } : {}),
      })
      .sortBy({ sortBy: pickSort(q.sort, SORTABLE, 'createdAt'), sortOrder: q.order })
      .paginate({ page: q.page, limit: q.limit })
      .select(jobSelect)
      .executeWithMeta() as Promise<JobPage>,

  /**
   * Lists that have worker-crashed sites now, each with the job that stands for it (the active one, else the
   * newest) and how many such sites there are.
   */
  crashedJobs: () =>
    prisma.$queryRaw<{ id: number; crashed: number }[]>`
      SELECT DISTINCT ON (j.list_id) j.id, s.crashed FROM scrape_jobs j
      JOIN (SELECT list_id, count(*)::int AS crashed FROM list_sites WHERE error = 'worker-crashed' GROUP BY list_id) s
        ON s.list_id = j.list_id
      ORDER BY j.list_id, j.status IN ('QUEUED', 'RUNNING', 'PAUSED') DESC, j.created_at DESC, j.id DESC`,

  findById: (id: number) => prisma.scrapeJob.findUnique({ where: { id }, select: jobSelect }),

  /** Whether the job was a re-scrape of a finished list (its stored options carry `fresh`). */
  async wasRescrape(id: number): Promise<boolean> {
    const j = await prisma.scrapeJob.findUnique({ where: { id }, select: { options: true } });
    return (j?.options as { fresh?: boolean } | null)?.fresh === true;
  },

  /** Queues a job and marks its list QUEUED, in one transaction. The partial unique index refuses a second active job. */
  create: (data: {
    listId: number;
    kind: JobKindValue;
    priority: number;
    runAt?: Date;
    options?: Prisma.InputJsonValue;
    createdBy: string;
  }) =>
    prisma.$transaction(async (tx) => {
      const job = await tx.scrapeJob.create({
        data: { ...data, runAt: data.runAt ?? new Date() },
        select: jobSelect,
      });
      await tx.list.update({ where: { id: data.listId }, data: { status: 'QUEUED' } });
      return job;
    }),

  /** Cancels a queued or running job; returns the list id, or null when it had already ended. */
  async cancel(id: number): Promise<{ listId: number; wasRunning: boolean } | null> {
    return prisma.$transaction(async (tx) => {
      const job = await tx.scrapeJob.findUnique({ where: { id }, select: { listId: true, status: true } });
      if (!job || (job.status !== 'QUEUED' && job.status !== 'RUNNING' && job.status !== 'PAUSED'))
        return null;
      // Guarded by status: a job that finished since the read above must not become CANCELLED.
      const { count } = await tx.scrapeJob.updateMany({
        where: { id, status: { in: ['QUEUED', 'RUNNING', 'PAUSED'] } },
        data: { status: 'CANCELLED', finishedAt: new Date(), lockedBy: null },
      });
      if (count === 0) return null;
      const list = await tx.list.findUniqueOrThrow({ where: { id: job.listId }, select: { summary: true } });
      await tx.list.update({ where: { id: job.listId }, data: { status: list.summary ? 'DONE' : 'IDLE' } });
      return { listId: job.listId, wasRunning: job.status === 'RUNNING' };
    });
  },

  /**
   * Pauses a queued or running job: it keeps its list (no other job can be queued) but no worker takes it.
   * A running job's interrupted attempt doesn't count; its stored sites are kept, so resuming continues from them.
   */
  async pause(id: number): Promise<{ listId: number; wasRunning: boolean } | null> {
    return prisma.$transaction(async (tx) => {
      const job = await tx.scrapeJob.findUnique({ where: { id }, select: { listId: true, status: true } });
      if (!job || (job.status !== 'QUEUED' && job.status !== 'RUNNING')) return null;
      const running = job.status === 'RUNNING';
      const { count } = await tx.scrapeJob.updateMany({
        where: { id, status: job.status }, // unchanged since the read: a job that just finished stays finished
        data: { status: 'PAUSED', lockedBy: null, ...(running ? { attempts: { decrement: 1 } } : {}) },
      });
      if (count === 0) return null;
      const list = await tx.list.findUniqueOrThrow({ where: { id: job.listId }, select: { summary: true } });
      await tx.list.update({ where: { id: job.listId }, data: { status: list.summary ? 'DONE' : 'IDLE' } });
      return { listId: job.listId, wasRunning: running };
    });
  },

  /** Queues a paused job again (null when it isn't paused). */
  async resume(id: number): Promise<{ listId: number } | null> {
    return prisma.$transaction(async (tx) => {
      const res = await tx.scrapeJob.updateMany({
        where: { id, status: 'PAUSED' },
        data: { status: 'QUEUED', runAt: new Date() },
      });
      if (!res.count) return null;
      const job = await tx.scrapeJob.findUniqueOrThrow({ where: { id }, select: { listId: true } });
      await tx.list.update({ where: { id: job.listId }, data: { status: 'QUEUED' } });
      return job;
    });
  },

  /**
   * Runs a failed or cancelled job again as the same row: queued with a fresh attempt count and settings snapshot.
   * The sites it already stored stay stored (they carry its id), so it continues where it stopped.
   * Null when the job isn't failed or cancelled. The one-active-job index refuses it while another job of the list is active.
   */
  async rerun(id: number, rescrape: boolean): Promise<{ listId: number } | null> {
    return prisma.$transaction(async (tx) => {
      const res = await tx.scrapeJob.updateMany({
        where: { id, status: { in: ['FAILED', 'CANCELLED'] } },
        data: {
          status: 'QUEUED',
          attempts: 0,
          error: null,
          finishedAt: null,
          lockedBy: null,
          heartbeatAt: null,
          runAt: new Date(),
          options: rescrape ? { fresh: true } : {},
        },
      });
      if (!res.count) return null;
      const job = await tx.scrapeJob.findUniqueOrThrow({ where: { id }, select: { listId: true } });
      await tx.list.update({ where: { id: job.listId }, data: { status: 'QUEUED' } });
      // Run again by hand: sites the worker died on get a clean start too.
      await tx.listSite.updateMany({
        where: { listId: job.listId, crashes: { gt: 0 } },
        data: { crashes: 0 },
      });
      return job;
    });
  },

  /** Deletes a job that has ended; a queued or running job is left alone (count 0). */
  deleteEnded: (id: number) =>
    prisma.scrapeJob.deleteMany({ where: { id, status: { in: ['COMPLETED', 'FAILED', 'CANCELLED'] } } }),

  setPriority: (id: number, priority: number) =>
    prisma.scrapeJob.updateMany({ where: { id, status: 'QUEUED' }, data: { priority } }),

  activeForList: (listId: number) =>
    prisma.scrapeJob.findFirst({
      where: { listId, status: { in: ['QUEUED', 'RUNNING', 'PAUSED'] } },
      select: { id: true },
    }),

  counts: () => prisma.scrapeJob.groupBy({ by: ['status'], _count: { _all: true } }),
};
