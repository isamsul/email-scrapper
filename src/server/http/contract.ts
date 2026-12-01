import { z } from 'zod';
import type { AppErrorShape } from '@/server/errors/app-error';

/** The API's response envelope (ARCHITECTURE.md, "API contract"). Shared by routes, the API client and the UI. */
export interface PageMeta {
  page: number;
  limit: number;
  total: number | null;
  totalPage: number | null;
}

export type ApiSuccess<T> = { success: true; data: T; meta?: PageMeta };
export type ApiFailure = { success: false; error: Omit<AppErrorShape, 'status'> & { requestId?: string } };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export const API_VERSION = 'v1';
export const MAX_PAGE_SIZE = 100;

/** `?page&limit&q&sort&order`, shared by every list endpoint; the page size is clamped to MAX_PAGE_SIZE. */
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .default(20)
    .transform((n) => Math.min(n, MAX_PAGE_SIZE)),
  q: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((s) => s || undefined),
  sort: z.string().trim().max(50).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

/** A sort key validated against the fields a resource allows. */
export const pickSort = <K extends string>(
  sort: string | undefined,
  allowed: readonly K[],
  fallback: K,
): K => ((allowed as readonly string[]).includes(sort ?? '') ? (sort as K) : fallback);
