import { z } from 'zod';
import { parseSuffixes } from '@/modules/scraper/engine/filter';

const flag = z
  .enum(['1', '0', 'true', 'false'])
  .optional()
  .transform((v) => v === '1' || v === 'true');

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

export const exportQuerySchema = z
  .object({
    lists: z
      .string()
      .max(2000)
      .optional()
      .transform((s) =>
        s
          ? [
              ...new Set(
                s
                  .split(',')
                  .map(Number)
                  .filter((n) => Number.isInteger(n) && n > 0),
              ),
            ]
          : [],
      ),
    categoryId: z.coerce.number().int().positive().optional(),
    unique: flag,
    generic: flag,
    include: suffixes('include-suffix'),
    exclude: suffixes('exclude-suffix'),
  })
  .refine((v) => v.lists.length || v.categoryId, {
    path: ['lists'],
    message: 'Choose lists or a category to export.',
  })
  .refine((v) => v.lists.length <= 200, { path: ['lists'], message: 'Export at most 200 lists at once.' });

export type ExportQuery = z.infer<typeof exportQuerySchema>;
