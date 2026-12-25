import type { JobKindValue } from './jobs.schema';

export type JobStatusValue = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'PAUSED';

export interface JobDto {
  id: number;
  listId: number;
  listName: string;
  categoryName: string;
  kind: JobKindValue;
  status: JobStatusValue;
  priority: number;
  runAt: string;
  attempts: number;
  maxAttempts: number;
  sitesTotal: number;
  sitesDone: number;
  emailsFound: number;
  error: string | null;
  summaryText: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  /** Worker-crashed sites the list has now; set on one job per list (the active one, else the newest). */
  crashedSites: number;
}

export const JOB_KIND_LABEL: Record<JobKindValue, string> = {
  SCRAPE: 'Scrape',
  NEW_ONLY: 'New sites only',
  RETRY_FAILED: 'Retry failed',
  RETRY_RATE_LIMITED: 'Retry rate-limited',
  RETRY_BUDGET: 'Continue out-of-time',
  RETRY_CAPPED: 'Continue capped',
  RETRY_CRASHED: 'Retry worker-crashed',
  REBUILD: 'Rebuild output',
};
