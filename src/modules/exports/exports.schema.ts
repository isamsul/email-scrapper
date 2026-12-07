import { z } from 'zod';
import { parseSuffixes } from '@/modules/scraper/engine/filter';
import { listQuerySchema } from '@/server/http/contract';
import { DEFAULT_COLUMNS, EXPORT_COLUMNS } from './exports.columns';

export const MAX_EXPORT_LISTS = 200;

/** `'1'`, `'true'` turn it on; `'0'`, `'false'` off; absent means `fallback`. */
const flag = (fallback: boolean) =>
  z
    .enum(['1', '0', 'true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === '1' || v === 'true'));

/** `1,2,3` → `[1, 2, 3]` (unique, positive integers only; anything else is dropped). */
const ids = (max: number, message: string) =>
  z
    .string()
    .max(2000)
    .optional()
    .transform((s) => [
      ...new Set(
        (s ?? '')
          .split(',')
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0),
      ),
    ])
    .refine((v) => v.length <= max, { message });

/** `suffix,suffix` (leading dot optional), checked with the scraper's own rules. */
const suffixes = (name: string) =>
  z
    .string()
    .max(500)
    .optional()
    .transform((raw, ctx) => {
      try {
        return parseSuffixes(raw ?? '', name);
      } catch (err) {
        ctx.addIssue({
          code: 'custom',
          message: err instanceof Error ? err.message.replace(/^--[\w-]+: /, '') : 'Not a domain suffix.',
        });
        return z.NEVER;
      }
    });

/** Which emails: the table's search and filters, and exactly what an export of that view contains. */
export const emailFilterSchema = z.object({
  q: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((s) => s || undefined),
  lists: ids(MAX_EXPORT_LISTS, `Choose at most ${MAX_EXPORT_LISTS} lists.`),
  categoryId: ids(100, 'Choose at most 100 categories.'),
  unique: flag(true), // each address once (the first row of it wins); on unless `unique=0`
  generic: flag(false),
  include: suffixes('include-suffix'),
  exclude: suffixes('exclude-suffix'),
});

export const EMAIL_SORTS = ['default', 'email', 'name', 'list'] as const;

/** The emails table: the filter, a page and a sort (`default` is the export order: category, list, position). */
export const emailListQuerySchema = emailFilterSchema.extend({
  page: listQuerySchema.shape.page,
  limit: listQuerySchema.shape.limit,
  sort: z.enum(EMAIL_SORTS).catch('default').default('default'),
  order: z.enum(['asc', 'desc']).default('asc'),
});

/** `name,email,list`: the CSV columns, in their fixed order; `email` is always there. */
const columns = z
  .string()
  .max(200)
  .optional()
  .transform((s, ctx) => {
    if (!s) return DEFAULT_COLUMNS;
    const wanted = new Set(s.split(',').map((c) => c.trim()));
    const unknown = [...wanted].filter((c) => !(EXPORT_COLUMNS as readonly string[]).includes(c));
    if (unknown.length) {
      ctx.addIssue({ code: 'custom', message: `Unknown column: ${unknown.join(', ')}.` });
      return z.NEVER;
    }
    wanted.add('email');
    return EXPORT_COLUMNS.filter((c) => wanted.has(c));
  });

export const exportQuerySchema = emailFilterSchema.extend({ columns });

/** What a view sends to the count action: the URL's own text values. */
export const exportParamsSchema = z.object({
  q: z.string().max(200).optional(),
  lists: z.string().max(2000).optional(),
  categoryId: z.string().max(2000).optional(),
  unique: z.string().max(5).optional(),
  generic: z.string().max(5).optional(),
  include: z.string().max(500).optional(),
  exclude: z.string().max(500).optional(),
  columns: z.string().max(200).optional(),
});

export type ExportFilter = z.infer<typeof emailFilterSchema>;
export type EmailListQuery = z.infer<typeof emailListQuerySchema>;
export type ExportQuery = z.infer<typeof exportQuerySchema>;
export type ExportParams = z.infer<typeof exportParamsSchema>;
