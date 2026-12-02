import { QUICK_LIMITS, type ScraperSettings } from '@/modules/config/config.schema';
import { prisma } from '@/server/db';
import type { CrawlOptions } from '../engine/crawler';

/** What a job runs with: the global settings at the moment it starts (stored on the job). */
export interface JobSettings extends ScraperSettings {
  fresh?: boolean; // a re-scrape of a finished list: every stored page is asked about again
}

export async function loadSettings(): Promise<ScraperSettings> {
  const c = await prisma.scraperConfig.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  const { id: _id, version: _v, updatedAt: _u, updatedBy: _b, ...settings } = c;
  // Rows saved before the bounds were lowered are not re-validated, so the worker clamps them itself.
  return {
    ...settings,
    concurrency: Math.min(settings.concurrency, 12),
    pageConcurrency: Math.min(settings.pageConcurrency, 6),
    browserPool: Math.min(settings.browserPool, 3),
    parallelLists: Math.min(settings.parallelLists, 2),
  };
}

/** The engine's per-site limits for these settings (the quick preset caps pages, browser pages and time). */
export function crawlOptionsOf(s: ScraperSettings): CrawlOptions {
  const q = s.quick ? QUICK_LIMITS : null;
  return {
    maxPages: q ? (s.maxPages ? Math.min(s.maxPages, q.maxPages) : q.maxPages) : s.maxPages,
    browserPages: q ? Math.min(s.browserPages, q.browserPages) : s.browserPages,
    maxDepth: s.maxDepth,
    budgetMs: (q ? Math.min(s.budgetMinutes, q.budgetMinutes) : s.budgetMinutes) * 60_000,
    pageConcurrency: s.pageConcurrency,
  };
}

/** For the summary: one line describing the limits a job ran with. */
export function describeSettings(s: ScraperSettings): string {
  const o = crawlOptionsOf(s);
  return `${o.maxPages || 'unlimited'} pages, ${o.browserPages} browser pages, depth ${o.maxDepth || 'unlimited'}, ${o.budgetMs / 60_000} min/site, ${s.concurrency} sites in parallel, ${s.pageConcurrency} requests per site, ${s.hostConcurrency} per server, pages revalidated after ${s.revalidateDays} days${s.checkMx ? ', MX check' : ''}${s.ignoreRobotDisallow ? ', robots Disallow ignored' : ''}`;
}
