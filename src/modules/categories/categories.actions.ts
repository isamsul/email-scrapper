'use server';

import { refresh } from 'next/cache';
import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import { categoryIdParamsSchema, createCategorySchema } from './categories.schema';
import type { CategoryDto } from './categories.types';

export async function createCategoryAction(input: unknown): Promise<ActionResult<CategoryDto>> {
  return runAction(createCategorySchema, input, async (body) => {
    await actionUser();
    const { data } = await api<CategoryDto>('/categories', { method: 'POST', body });
    refresh();
    return { data, message: `Category “${data.name}” created.` };
  });
}

export async function deleteCategoryAction(id: number): Promise<ActionResult<null>> {
  return runAction(categoryIdParamsSchema, { id }, async ({ id: categoryId }) => {
    await actionUser(true);
    await api(`/categories/${categoryId}`, { method: 'DELETE' });
    refresh();
    return { data: null, message: 'Category deleted.' };
  });
}
