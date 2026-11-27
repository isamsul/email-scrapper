import { z } from 'zod';

export const categoryNameSchema = z
  .string()
  .trim()
  .min(2, 'Use at least 2 characters.')
  .max(60, 'Use at most 60 characters.')
  .regex(/^[\p{L}\p{N} &()._-]+$/u, 'Use letters, numbers, spaces and - _ . & ( ) only.');

export const createCategorySchema = z.object({ name: categoryNameSchema });
export const categoryIdParamsSchema = z.object({ id: z.coerce.number().int().positive() });

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const slugify = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'category';
