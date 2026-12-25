import type { JobKindValue } from '@/modules/jobs/jobs.schema';
import type { ListDetailDto } from './lists.types';

/** What can be started for a list: job actions, plus `cancel` (stops the active job). */
export type ListAction =
  | 'scrape'
  | 'rescrape'
  | 'RETRY_FAILED'
  | 'RETRY_RATE_LIMITED'
  | 'RETRY_BUDGET'
  | 'RETRY_CAPPED'
  | 'RETRY_CRASHED'
  | 'REBUILD';

type Facts = Pick<ListDetailDto, 'summary' | 'states' | 'activeJobId'>;
export type ActionPlan = { kind: JobKindValue; rescrape: boolean } | { skip: string };

/**
 * The one rule for "can this action run for this list, and as which job": the list page's buttons and the bulk
 * actions both ask it, so they never disagree. A list with an active job allows nothing but cancelling.
 */
export function planAction(list: Facts, action: ListAction): ActionPlan {
  if (list.activeJobId) return { skip: 'a job is already queued or running' };
  const counts = list.summary?.counts ?? {};
  const scraped = list.states.DONE + list.states.FAILED > 0;
  const job = (kind: JobKindValue, rescrape = false): ActionPlan => ({ kind, rescrape });
  switch (action) {
    case 'scrape':
      if (list.states.PENDING === 0) return { skip: 'no sites left to scrape' };
      return job(scraped ? 'NEW_ONLY' : 'SCRAPE');
    case 'rescrape':
      return scraped ? job('SCRAPE', true) : { skip: 'not scraped yet' };
    case 'RETRY_FAILED':
      return (counts.failed ?? 0) > 0 ? job(action) : { skip: 'no failed sites' };
    case 'RETRY_RATE_LIMITED':
      return (counts.rateLimitedSites ?? 0) > 0 ? job(action) : { skip: 'no rate-limited sites' };
    case 'RETRY_BUDGET':
      return (counts.outOfTimeSites ?? 0) > 0 ? job(action) : { skip: 'no out-of-time sites' };
    case 'RETRY_CAPPED':
      return (counts.cappedSites ?? 0) > 0 ? job(action) : { skip: 'no capped sites' };
    case 'RETRY_CRASHED':
      return (list.summary?.reasons?.['worker-crashed'] ?? 0) > 0
        ? job(action)
        : { skip: 'no worker-crashed sites' };
    case 'REBUILD':
      return scraped ? job(action) : { skip: 'not scraped yet' };
  }
}

export const canRun = (list: Facts, action: ListAction): boolean => !('skip' in planAction(list, action));
