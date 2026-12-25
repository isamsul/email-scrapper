import 'server-only';
import { auditService } from '@/modules/audit';
import { CHANNELS, notify } from '@/modules/scraper/queue/channels';
import type { SessionUser } from '@/modules/users/users.types';
import { AppError } from '@/server/errors';
import type { PageMeta, Paginated } from '@/server/http/contract';
import { jobsRepository } from './jobs.repository';
import type { EnqueueJobInput, JobListQuery } from './jobs.schema';
import type { JobDto } from './jobs.types';

type Row = NonNullable<Awaited<ReturnType<typeof jobsRepository.findById>>>;

const iso = (d: Date | null) => (d ? d.toISOString() : null);

const crashedByJob = async () => new Map((await jobsRepository.crashedJobs()).map((r) => [r.id, r.crashed]));

export function toJobDto(j: Row, crashedSites = 0): JobDto {
  const summary = j.summary as { text?: string } | null;
  return {
    id: j.id,
    listId: j.listId,
    listName: j.list.name,
    categoryName: j.list.category.name,
    kind: j.kind,
    status: j.status,
    priority: j.priority,
    runAt: j.runAt.toISOString(),
    attempts: j.attempts,
    maxAttempts: j.maxAttempts,
    sitesTotal: j.sitesTotal,
    sitesDone: j.sitesDone,
    emailsFound: j.emailsFound,
    error: j.error,
    summaryText: summary?.text ?? null,
    startedAt: iso(j.startedAt),
    finishedAt: iso(j.finishedAt),
    createdAt: j.createdAt.toISOString(),
    crashedSites,
  };
}

export const jobsService = {
  async list(q: JobListQuery): Promise<Paginated<JobDto>> {
    const crashed = await crashedByJob();
    const { data, meta } = await jobsRepository.list(q, q.crashed ? [...crashed.keys()] : undefined);
    return { items: data.map((j) => toJobDto(j, crashed.get(j.id))), meta: meta as PageMeta };
  },

  async get(id: number): Promise<JobDto> {
    const j = await jobsRepository.findById(id);
    if (!j) throw AppError.notFound('Job');
    return toJobDto(j, (await crashedByJob()).get(id));
  },

  /** Queues a job for a list and rings the workers' doorbell. One active job per list. */
  async enqueue(input: EnqueueJobInput, actor: SessionUser, ip: string): Promise<JobDto> {
    try {
      const job = await jobsRepository.create({
        listId: input.listId,
        kind: input.kind,
        priority: input.priority,
        runAt: input.runAt,
        options: input.rescrape ? { fresh: true } : {},
        createdBy: actor.id,
      });
      await auditService.record({
        actorId: actor.id,
        action: 'job.enqueue',
        target: `list:${input.listId}`,
        meta: { jobId: job.id, kind: input.kind },
        ip,
      });
      await notify(CHANNELS.jobs, { jobId: job.id });
      await notify(CHANNELS.events, { listId: input.listId, jobId: job.id });
      return toJobDto(job);
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002')
        throw AppError.conflict('This list already has a job queued or running.');
      throw err;
    }
  },

  async cancel(id: number, actor: SessionUser, ip: string): Promise<JobDto> {
    const res = await jobsRepository.cancel(id);
    if (!res) throw AppError.conflict('This job has already finished.');
    if (res.wasRunning) await notify(CHANNELS.control, { cancel: id });
    await notify(CHANNELS.events, { listId: res.listId, jobId: id });
    await auditService.record({ actorId: actor.id, action: 'job.cancel', target: `job:${id}`, ip });
    return this.get(id);
  },

  /** Pauses a queued or running job; a running one is stopped by its worker and resumes from its stored sites. */
  async pause(id: number, actor: SessionUser, ip: string): Promise<JobDto> {
    const res = await jobsRepository.pause(id);
    if (!res) throw AppError.conflict('Only queued or running jobs can be paused.');
    if (res.wasRunning) await notify(CHANNELS.control, { pause: id });
    await notify(CHANNELS.events, { listId: res.listId, jobId: id });
    await auditService.record({ actorId: actor.id, action: 'job.pause', target: `job:${id}`, ip });
    return this.get(id);
  },

  async resume(id: number, actor: SessionUser, ip: string): Promise<JobDto> {
    const res = await jobsRepository.resume(id);
    if (!res) throw AppError.conflict('Only paused jobs can be resumed.');
    await notify(CHANNELS.jobs, { jobId: id });
    await notify(CHANNELS.events, { listId: res.listId, jobId: id });
    await auditService.record({ actorId: actor.id, action: 'job.resume', target: `job:${id}`, ip });
    return this.get(id);
  },

  /** Runs a failed or cancelled job again: the same job goes back to the queue and continues from its stored sites. */
  async requeue(id: number, actor: SessionUser, ip: string): Promise<JobDto> {
    const j = await this.get(id);
    if (j.status !== 'FAILED' && j.status !== 'CANCELLED')
      throw AppError.conflict('Only failed or cancelled jobs can run again.');
    const rescrape = await jobsRepository.wasRescrape(id); // a plain requeue of a re-scrape would crawl nothing
    let res: { listId: number } | null;
    try {
      res = await jobsRepository.rerun(id, rescrape);
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002')
        throw AppError.conflict('This list already has a job queued or running.');
      throw err;
    }
    if (!res) throw AppError.conflict('Only failed or cancelled jobs can run again.');
    await auditService.record({ actorId: actor.id, action: 'job.requeue', target: `job:${id}`, ip });
    await notify(CHANNELS.jobs, { jobId: id });
    await notify(CHANNELS.events, { listId: res.listId, jobId: id });
    return this.get(id);
  },

  async setPriority(id: number, priority: number, actor: SessionUser, ip: string): Promise<JobDto> {
    const res = await jobsRepository.setPriority(id, priority);
    if (!res.count) throw AppError.conflict('Only queued jobs can change priority.');
    await auditService.record({
      actorId: actor.id,
      action: 'job.update',
      target: `job:${id}`,
      meta: { priority },
      ip,
    });
    return this.get(id);
  },

  /** Removes an ended job from the history; the list and its results are kept. */
  async delete(id: number, actor: SessionUser, ip: string): Promise<void> {
    const j = await this.get(id);
    const res = await jobsRepository.deleteEnded(id);
    if (!res.count) throw AppError.conflict('Cancel this job before deleting it.');
    await auditService.record({
      actorId: actor.id,
      action: 'job.delete',
      target: `job:${id}`,
      meta: { listId: j.listId, kind: j.kind },
      ip,
    });
    await notify(CHANNELS.events, { listId: j.listId, jobId: id });
  },

  async activeJobId(listId: number): Promise<number | null> {
    return (await jobsRepository.activeForList(listId))?.id ?? null;
  },

  /** Jobs per status, plus CRASHED: the lists that still have worker-crashed sites. */
  async counts(): Promise<Record<string, number>> {
    const [byStatus, crashed] = await Promise.all([jobsRepository.counts(), jobsRepository.crashedJobs()]);
    return {
      ...Object.fromEntries(byStatus.map((c) => [c.status, c._count._all])),
      CRASHED: crashed.length,
    };
  },
};
