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

/**
 * Which sites a job crawls, and how. SCRAPE / NEW_ONLY take every site not stored yet (a re-scrape: every site); a retry asks the engine's
 * planRetries() which stored sites to re-crawl or continue. Sites this job already stored (an earlier attempt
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
