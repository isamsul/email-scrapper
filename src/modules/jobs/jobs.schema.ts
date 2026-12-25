import { z } from 'zod';
import { listQuerySchema } from '@/server/http/contract';

export const jobKindSchema = z.enum([
  'SCRAPE',
  'NEW_ONLY',
  'RETRY_FAILED',
  'RETRY_RATE_LIMITED',
  'RETRY_BUDGET',
  'RETRY_CAPPED',
  'RETRY_CRASHED',
  'REBUILD',
]);
export const jobStatusSchema = z.enum(['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED', 'PAUSED']);

export const enqueueJobSchema = z.object({
  listId: z.coerce.number().int().positive(),
  kind: jobKindSchema,
  priority: z.coerce.number().int().min(-10).max(10).default(0),
  runAt: z.coerce.date().optional(),
  rescrape: z.boolean().default(false), // SCRAPE of a finished list: crawl every site again
});

export const updateJobSchema = z.object({ priority: z.coerce.number().int().min(-10).max(10) });

export const jobListQuerySchema = listQuerySchema.extend({
  status: jobStatusSchema.optional(),
  listId: z.coerce.number().int().positive().optional(),
  /** Only lists that still have worker-crashed sites: one job each (the status filter is ignored). */
  crashed: z.literal('1').optional(),
});

export const jobIdParamsSchema = z.object({ id: z.coerce.number().int().positive() });

export type EnqueueJobInput = z.infer<typeof enqueueJobSchema>;
export type JobListQuery = z.infer<typeof jobListQuerySchema>;
export type JobKindValue = z.infer<typeof jobKindSchema>;
