import { z } from 'zod';
import { categoryNameSchema } from '@/modules/categories/categories.schema';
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
    message: 'Choose a category or name a new one.',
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

export const listListQuerySchema = listQuerySchema.extend({
  categoryId: z.coerce.number().int().positive().optional(),
  status: listStatusSchema.optional(),
});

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
