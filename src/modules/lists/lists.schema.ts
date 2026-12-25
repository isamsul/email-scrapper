import { z } from 'zod';
import { categoryNameSchema } from '@/modules/categories/categories.schema';
import { datesInOrder, DATES_IN_ORDER, uploadDateFields } from '@/lib/date-range';
import { listQuerySchema } from '@/server/http/contract';

export const MAX_FILES = 20;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_SITES_PER_FILE = 50_000;

export const listStatusSchema = z.enum(['IDLE', 'QUEUED', 'RUNNING', 'DONE', 'FAILED']);

/** The upload form's fields besides the files (multipart: everything arrives as strings). */
export const importOptionsSchema = z
  .object({
    categoryId: z.coerce.number().int().positive().optional(),
    newCategory: categoryNameSchema.optional().or(z.literal('').transform(() => undefined)),
    start: z.enum(['now', 'later', 'manual']).default('now'),
    runAt: z.coerce
      .date()
      .optional()
      .or(z.literal('').transform(() => undefined)),
    priority: z.coerce.number().int().min(-10).max(10).default(0),
  })
  .refine((v) => v.categoryId || v.newCategory, {
    path: ['categoryId'],
    message: 'Choose a category.',
  })
  .refine((v) => v.start !== 'later' || (v.runAt && v.runAt.getTime() > Date.now()), {
    path: ['runAt'],
    message: 'Pick a time in the future.',
  });

/** Client-side check of the chosen files, mirrored by the server. */
export const uploadFilesSchema = z
  .array(z.custom<File>((f) => typeof File !== 'undefined' && f instanceof File, 'Choose a file.'))
  .min(1, 'Choose at least one CSV file.')
  .max(MAX_FILES, `Upload at most ${MAX_FILES} files at once.`)
  .refine((fs) => fs.every((f) => /\.csv$/i.test(f.name)), 'Only .csv files can be uploaded.')
  .refine(
    (fs) => fs.every((f) => f.size <= MAX_FILE_BYTES),
    `Each file must be under ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
  );

/** `?categoryId=3,7,12` (a single id works too): the lists of any of these categories. */
const categoryIdsSchema = z
  .preprocess(
    (v) =>
      typeof v === 'string'
        ? v
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : v,
    z.array(z.coerce.number().int().positive()).max(1000).optional(),
  )
  .transform((ids) => (ids?.length ? ids : undefined));

const listFilterFields = {
  q: listQuerySchema.shape.q,
  categoryId: categoryIdsSchema,
  status: listStatusSchema.optional(),
  ...uploadDateFields,
};

export const listListQuerySchema = listQuerySchema
  .extend(listFilterFields)
  .refine(datesInOrder, DATES_IN_ORDER);

/** The search and filters of the lists table: what "select all matching" stands for. */
export const listFilterSchema = z.object(listFilterFields).refine(datesInOrder, DATES_IN_ORDER);

export const siteListQuerySchema = listQuerySchema.extend({
  state: z.enum(['PENDING', 'DONE', 'FAILED']).optional(),
  order: z.enum(['asc', 'desc']).default('asc'),
});

export const emailListQuerySchema = listQuerySchema.extend({ order: z.enum(['asc', 'desc']).default('asc') });

export const listIdParamsSchema = z.object({ id: z.coerce.number().int().positive() });

export type ImportOptions = z.infer<typeof importOptionsSchema>;
export type ListListQuery = z.infer<typeof listListQuerySchema>;
export type SiteListQuery = z.infer<typeof siteListQuerySchema>;
export type EmailListQuery = z.infer<typeof emailListQuerySchema>;

/** At most this many lists are handled by one "all matching" bulk action. */
export const MAX_BULK_MATCHING = 1000;

const bulkIdsSchema = z
  .array(z.coerce.number().int().positive())
  .min(1, 'Select at least one list.')
  .max(100, 'Select at most 100 lists at once.')
  .transform((ids) => [...new Set(ids)]);

/** The lists a bulk action covers: ticked ids, or every list matching the table's search and filters. */
const bulkTargetSchema = z.object({ ids: bulkIdsSchema.optional(), filter: listFilterSchema.optional() });
const oneTarget = (v: { ids?: unknown; filter?: unknown }) =>
  (v.ids === undefined) !== (v.filter === undefined);
const TARGET_MESSAGE = 'Select lists, or all matching lists.';

export const bulkActionSchema = bulkTargetSchema
  .extend({
    action: z.enum([
      'scrape',
      'rescrape',
      'RETRY_FAILED',
      'RETRY_RATE_LIMITED',
      'RETRY_BUDGET',
      'RETRY_CAPPED',
      'RETRY_CRASHED',
      'REBUILD',
      'cancel',
    ]),
  })
  .refine(oneTarget, TARGET_MESSAGE);
export const bulkDeleteSchema = bulkTargetSchema.refine(oneTarget, TARGET_MESSAGE);
export const bulkCategorySchema = bulkTargetSchema
  .extend({ categoryId: z.coerce.number().int().positive('Choose a category.') })
  .refine(oneTarget, TARGET_MESSAGE);

export type BulkActionInput = z.infer<typeof bulkActionSchema>;
export type BulkTarget = z.infer<typeof bulkDeleteSchema>;
export type ListFilter = z.infer<typeof listFilterSchema>;
