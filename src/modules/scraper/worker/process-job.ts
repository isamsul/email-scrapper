import pLimit from 'p-limit';
import type { JobKind } from '@/generated/prisma/enums';
import { prisma } from '@/server/db';
import { logger, withLogContext } from '@/server/logger';
import { setBrowserConcurrency } from '../engine/browser';
import { CACHE_VERSION, mergeResults, type SiteResult } from '../engine/crawler';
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
import type { MemoryGuard } from './memory-guard';
import { byCrashes, MAX_CRASHES, planJob, type SiteTask } from './plan';
import { crawlOptionsOf, describeSettings, loadSettings, type JobSettings } from './settings';

export interface JobContext {
  job: ClaimedJob;
  workerId: string;
  store: PageStore;
  cancel: AbortSignal;
  memory: MemoryGuard;
}

const MODE_LABEL: Record<JobKind, string> = {
  SCRAPE: 'scrape',
  NEW_ONLY: 'new sites only',
  RETRY_FAILED: 'retry failed',
  RETRY_RATE_LIMITED: 'retry rate-limited',
  RETRY_BUDGET: 'continue out-of-time',
  RETRY_CAPPED: 'continue capped',
  RETRY_CRASHED: 'retry worker-crashed',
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

/** What is stored for a site the worker keeps dying on. */
const crashedResult = (url: string): SiteResult => ({
  v: CACHE_VERSION,
  site: url,
  finalUrl: url,
  business: baseHost(new URL(url).hostname),
  emails: [],
  pages: 0,
  usedBrowser: false,
  error: 'worker-crashed',
});

/** Crawls the planned sites in parallel; each finished site is stored at once (a crash loses only running ones). */
async function crawlSites({ ctx, settings, tasks, total, already, emailsBefore }: CrawlRun): Promise<void> {
  const { job, workerId, store, cancel, memory } = ctx;
  const cutoff = settings.fresh ? job.createdAt.getTime() : Date.now() - settings.revalidateDays * 86_400_000;
  const opts = { ...crawlOptionsOf(settings), pages: store.view(), pagesCutoff: cutoff };
  const changed = eventThrottle(job.listId, job.id);
  const stopped = () => cancel.aborted || isStopping();
  let done = already;
  let emails = emailsBefore;

  const finished = async (t: SiteTask, r: SiteResult | null, t0: number) => {
    done++;
    if (r) emails += r.emails.length - (t.previous?.emails.length ?? 0);
    await queueRepository.progress(
      job.id,
      workerId,
      { sitesTotal: total, sitesDone: done, emailsFound: emails },
      true,
    );
    changed();
    const what = r
      ? `${r.emails.length} emails, ${r.pages} pages${r.error ? `, ${r.error}` : ''}`
      : 'skipped, the worker kept stopping on it (earlier result kept)';
    logger[!r || (r.error && !r.emails.length) ? 'warn' : 'info'](
      { emails: r?.emails.length, pages: r?.pages, ms: Date.now() - t0 },
      `[${done}/${total}] ${baseHost(new URL(t.row.url).hostname)}: ${what}`,
    );
  };

  const crawl = async (t: SiteTask) => {
    if (!(await memory.enter(stopped))) return;
    try {
      const t0 = Date.now();
      await sitesRepository.began(t.row.id);
      let r: SiteResult = await runSite(t.row.url, opts, t.from, cancel);
      if (stopped()) {
        // Cut short: not stored, redone on resume. Only a stop because of memory counts against the site.
        if (!memory.restarting) await sitesRepository.stopped(t.row.id);
        return;
      }
      if (t.previous) r = mergeResults(t.previous, r);
      await sitesRepository.save(t.row.id, job.id, r);
      await finished(t, r, t0);
    } finally {
      memory.leave();
    }
  };

  const giveUp = async (t: SiteTask) => {
    if (stopped()) return;
    const r = t.row.state === 'PENDING' ? crashedResult(t.row.url) : null;
    if (r) await sitesRepository.save(t.row.id, job.id, r);
    else await sitesRepository.keep(t.row.id, job.id);
    await finished(t, r, Date.now());
  };

  const retryingCrashed = job.kind === 'RETRY_CRASHED';
  const plan = byCrashes(tasks, retryingCrashed ? 1 : MAX_CRASHES);
  const inSite = (run: (t: SiteTask) => Promise<void>) => (t: SiteTask) =>
    withLogContext({ site: t.row.url }, () => run(t));
  for (const t of plan.giveUp) await inSite(giveUp)(t);
  // One at a time for sites the worker already died on, and after two stops in a row without a finished site:
  // something is then too big to run beside others.
  const alone = retryingCrashed || job.attempts > 2;
  const limit = pLimit(alone ? 1 : settings.concurrency);
  await Promise.all(plan.together.map((t) => limit(() => inSite(crawl)(t))));
  for (const t of plan.alone) await inSite(crawl)(t);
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
