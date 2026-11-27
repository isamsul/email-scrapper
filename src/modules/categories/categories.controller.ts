import 'server-only';
import type { AuthedArgs } from '@/server/http/handle';
import { parseBody, parseParams } from '@/server/http/parse';
import { created, noContent, ok } from '@/server/http/response';
import { categoryIdParamsSchema, createCategorySchema } from './categories.schema';
import { categoriesService } from './categories.service';

export const categoriesController = {
  list: async () => ok(await categoriesService.all()),
  create: async ({ req }: AuthedArgs<unknown>) =>
    created(await categoriesService.create((await parseBody(req, createCategorySchema)).name)),
  remove: async ({ params }: AuthedArgs<{ id: string }>) => {
    await categoriesService.delete((await parseParams(params, categoryIdParamsSchema)).id);
    return noContent();
  },
};
