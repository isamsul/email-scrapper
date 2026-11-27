import pLimit from 'p-limit';
import type { JobKind } from '@/generated/prisma/enums';
import { prisma } from '@/server/db';
import { logger, withLogContext } from '@/server/logger';
import { setBrowserConcurrency } from '../engine/browser';
import { mergeResults, type SiteResult } from '../engine/crawler';
import { setHostConcurrency } from '../engine/http';
import { setIgnoreRobotDisallow } from '../engine/robots';
import { isStopping } from '../engine/stop';
import { runSite } from '../engine/run-site';
import { baseHost } from '../engine/urls';
import { CHANNELS, notify } from '../queue/channels';
import { queueRepository, type ClaimedJob } from '../queue/queue.repository';
import type { PageStore } from '../store/page-store';
import { sitesRepository } from '../store/sites.repository';
import { buildOutput } from './build-output';
import { planJob, type SiteTask } from './plan';
import { crawlOptionsOf, describeSettings, loadSettings, type JobSettings } from './settings';

export interface JobContext {
  job: ClaimedJob;
  workerId: string;
  store: PageStore;
  cancel: AbortSignal;
}

const MODE_LABEL: Record<JobKind, string> = {
  SCRAPE: 'scrape',
  NEW_ONLY: 'new sites only',
  RETRY_FAILED: 'retry failed',
  RETRY_RATE_LIMITED: 'retry rate-limited',
  RETRY_BUDGET: 'continue out-of-time',
  RETRY_CAPPED: 'continue capped',
  REBUILD: 'output rebuilt from stored results',
};

/** Sends "something changed" to the UI at most once a second per job. */
function eventThrottle(listId: number, jobId: number): () => void {
  let last = 0;
  return () => {
    if (Date.now() - last < 1000) return;
    last = Date.now();
    void notify(CHANNELS.events, { listId, jobId }).catch(() => undefined);
  };
}

/** The settings snapshot of a job: taken when it first starts, kept for its later attempts. */
async function jobSettings(job: ClaimedJob): Promise<JobSettings> {
  const saved = (job.options ?? {}) as Partial<JobSettings>;
  if (saved.concurrency) return saved as JobSettings;
  const settings: JobSettings = { ...(await loadSettings()), fresh: saved.fresh };
  await prisma.scrapeJob.update({ where: { id: job.id }, data: { options: { ...settings } } });
  return settings;
}

interface CrawlRun {
  ctx: JobContext;
  settings: JobSettings;
  tasks: SiteTask[];
  total: number;
  already: number;
  emailsBefore: number;
}

/** Crawls the planned sites in parallel; each finished site is stored at once (a crash loses only running ones). */
async function crawlSites({ ctx, settings, tasks, total, already, emailsBefore }: CrawlRun): Promise<void> {
  const { job, workerId, store, cancel } = ctx;
  const cutoff = settings.fresh ? job.createdAt.getTime() : Date.now() - settings.revalidateDays * 86_400_000;
  const opts = { ...crawlOptionsOf(settings), pages: store.view(), pagesCutoff: cutoff };
  const limit = pLimit(settings.concurrency);
  const changed = eventThrottle(job.listId, job.id);
  let done = already;
  let emails = emailsBefore;
  await Promise.all(
    tasks.map((t) =>
      limit(() =>
        withLogContext({ site: t.row.url }, async () => {
          if (cancel.aborted || isStopping()) return;
          const t0 = Date.now();
          let r: SiteResult = await runSite(t.row.url, opts, t.from, cancel);
          if (cancel.aborted || isStopping()) return; // cut short: not stored, redone on resume
          if (t.previous) r = mergeResults(t.previous, r);
          await sitesRepository.save(t.row.id, job.id, r);
          done++;
          emails += r.emails.length - (t.previous?.emails.length ?? 0);
          await queueRepository.progress(job.id, workerId, {
            sitesTotal: total,
            sitesDone: done,
            emailsFound: emails,
          });
          changed();
          const msg = `[${done}/${total}] ${baseHost(new URL(t.row.url).hostname)}: ${r.emails.length} emails, ${r.pages} pages${r.error ? `, ${r.error}` : ''}`;
          logger[r.error && !r.emails.length ? 'warn' : 'info'](
            { emails: r.emails.length, pages: r.pages, ms: Date.now() - t0 },
            msg,
          );
        }),
      ),
    ),
  );
}

/**
 * Runs one claimed job end to end: plan the sites, crawl them, rebuild the list's output rows and summary.
 * Returns the summary for the job row, or null when the job was cancelled or the process is stopping
 * (nothing is finalised, so the job resumes).
 */
export async function processJob(ctx: JobContext): Promise<object | null> {
  const { job } = ctx;
  const startedAt = Date.now();
  const settings = await jobSettings(job);
  setHostConcurrency(settings.hostConcurrency);
  setBrowserConcurrency(settings.browserPool);
  setIgnoreRobotDisallow(!!settings.ignoreRobotDisallow); // process-wide, as in the CLI: keep it equal across parallel lists
  ctx.store.forgetSitemaps();

  const rows = await sitesRepository.listSites(job.listId);
  const rescrape = !!settings.fresh;
  const tasks = planJob(
    job.kind,
    job.id,
    rows,
    crawlOptionsOf(settings).maxPages,
    rescrape,
    !!settings.ignoreRobotDisallow,
  );
  const stored = rows.filter((r) => r.state !== 'PENDING');
  const whole = (job.kind === 'SCRAPE' || job.kind === 'NEW_ONLY') && !rescrape;
  const already = whole ? stored.length : rows.filter((r) => r.jobId === job.id).length;
  const total = whole || rescrape ? rows.length : already + tasks.length;
  const emailsBefore = stored.reduce((n, r) => n + (Array.isArray(r.emails) ? r.emails.length : 0), 0);
  await queueRepository.progress(job.id, ctx.workerId, {
    sitesTotal: total,
    sitesDone: already,
    emailsFound: emailsBefore,
  });
  logger.info(
    { kind: job.kind, sites: rows.length, planned: tasks.length },
    `job ${job.id}: ${tasks.length} site(s) to crawl of ${rows.length}`,
  );

  await crawlSites({ ctx, settings, tasks, total, already, emailsBefore });
  await ctx.store.flush();
  if (ctx.cancel.aborted || isStopping()) return null;

  const mode =
    job.kind === 'REBUILD' ? MODE_LABEL.REBUILD : `${MODE_LABEL[job.kind]}: ${describeSettings(settings)}`;
  return buildOutput(job.listId, settings.checkMx, mode, startedAt);
}
