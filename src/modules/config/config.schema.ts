import { z } from 'zod';

const int = (min: number, max: number, label: string) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label}: at least ${min}.`)
    .max(max, `${label}: at most ${max}.`);

/** The global scraper settings, as edited on the config page. Bounds keep a 2 GB deployment safe. */
export const scraperSettingsSchema = z.object({
  quick: z.boolean(),
  maxPages: int(0, 100_000, 'Max pages'),
  browserPages: int(0, 500, 'Browser pages'),
  maxDepth: int(0, 50, 'Max depth'),
  budgetMinutes: int(1, 240, 'Time budget'),
  concurrency: int(1, 32, 'Sites in parallel'),
  pageConcurrency: int(1, 10, 'Requests per site'),
  hostConcurrency: int(1, 10, 'Requests per server'),
  browserPool: int(1, 8, 'Browser pages at once'),
  parallelLists: int(1, 4, 'Lists in parallel'),
  revalidateDays: int(0, 365, 'Revalidate after'),
  pageTtlDays: int(0, 3650, 'Keep cached pages'),
  checkMx: z.boolean(),
  ignoreRobotDisallow: z.boolean(),
});

export const updateConfigSchema = scraperSettingsSchema.extend({ version: z.coerce.number().int().min(1) });

export type ScraperSettings = z.infer<typeof scraperSettingsSchema>;
export type UpdateConfigInput = z.infer<typeof updateConfigSchema>;
export type ScraperSettingsForm = z.input<typeof updateConfigSchema>;

/** The CLI's --quick limits, applied on top of the settings when `quick` is on. */
export const QUICK_LIMITS = { maxPages: 150, browserPages: 30, budgetMinutes: 10 } as const;
