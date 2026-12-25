import type { JobKind } from '@/generated/prisma/enums';
import { planRetries, type RetryFlags } from '../engine/cache';
import type { ResumeParts, SiteResult } from '../engine/crawler';
import { sitesRepository, type ListSiteRow } from '../store/sites.repository';

export interface SiteTask {
  row: ListSiteRow;
  from?: { prev: SiteResult; parts: ResumeParts }; // continue from the saved state (resumeSite)
  previous?: SiteResult; // re-crawled row with emails: kept, plus what the re-crawl adds (mergeResults)
}

const RETRY_FLAGS: Partial<Record<JobKind, RetryFlags>> = {
  RETRY_FAILED: { failed: true, rateLimited: false, budget: false },
  RETRY_RATE_LIMITED: { failed: false, rateLimited: true, budget: false },
  RETRY_BUDGET: { failed: false, rateLimited: false, budget: true },
  RETRY_CAPPED: { failed: false, rateLimited: false, budget: false, capped: true },
};

/** Crawls of a site that may end with the worker dying before the site is given up. */
export const MAX_CRASHES = 3;

/**
 * Orders tasks by how often the worker died while crawling them. Most sites were only running beside the one at
 * fault, so the first time they just move to the end; twice, they run one at a time (`alone`), which shows whether it is
 * the site; a third time the job gives the site up instead of the site taking the whole list down. `max` is 1 for
 * sites that are already known suspects: one more try each, so several of them can't fail the job.
 */
export function byCrashes(
  tasks: SiteTask[],
  max = MAX_CRASHES,
): {
  together: SiteTask[];
  alone: SiteTask[];
  giveUp: SiteTask[];
} {
  const of = (test: (n: number) => boolean) =>
    tasks.filter((t) => t.row.crashes < max && test(t.row.crashes));
  return {
    together: [...of((n) => n === 0), ...of((n) => n === 1)],
    alone: of((n) => n > 1),
    giveUp: tasks.filter((t) => t.row.crashes >= max),
  };
}

/**
 * Which sites a job crawls, and how. SCRAPE / NEW_ONLY take every site not stored yet (a re-scrape: every site); a retry asks the engine's
 * planRetries() which stored sites to re-crawl or continue (RETRY_CRASHED: only
 * the sites given up as worker-crashed). Sites this job already stored (an earlier attempt
 * that died) are skipped, so a re-claimed job resumes where it stopped. REBUILD crawls nothing.
 */
export function planJob(
  kind: JobKind,
  jobId: number,
  rows: ListSiteRow[],
  maxPages: number,
  rescrape = false,
  ignoreRobotDisallow = false,
): SiteTask[] {
  if (kind === 'REBUILD') return [];
  const fresh = rows.filter((r) => r.jobId !== jobId);
  // A re-scrape crawls every site again; the old results count until each site's new one replaces them.
  if (kind === 'SCRAPE' && rescrape) return fresh.map((row) => ({ row }));
  if (kind === 'SCRAPE' || kind === 'NEW_ONLY')
    return fresh.filter((r) => r.state === 'PENDING').map((row) => ({ row }));
  if (kind === 'RETRY_CRASHED')
    return fresh.filter((r) => r.error === 'worker-crashed').map((row) => ({ row }));
  const flags = RETRY_FLAGS[kind];
  if (!flags) return [];
  const stored = fresh.filter((r) => r.state !== 'PENDING');
  const byUrl = new Map(stored.map((r) => [r.url, r]));
  const done = new Map(stored.map((r) => [r.url, sitesRepository.toResult(r)]));
  const plan = planRetries(done, { ...flags, maxPages, ignoreRobotDisallow });
  const tasks: SiteTask[] = [];
  for (const url of plan.recrawl) tasks.push({ row: byUrl.get(url)!, previous: plan.previous.get(url) });
  for (const [url, parts] of plan.resume)
    tasks.push({ row: byUrl.get(url)!, from: { prev: done.get(url)!, parts } });
  return tasks.sort((a, b) => a.row.position - b.row.position);
}
