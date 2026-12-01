import 'server-only';
import type { AuthedArgs } from '@/server/http/handle';
import { parseBody, parseParams, parseQuery } from '@/server/http/parse';
import { created, noContent, ok } from '@/server/http/response';
import { enqueueJobSchema, jobIdParamsSchema, jobListQuerySchema, updateJobSchema } from './jobs.schema';
import { jobsService } from './jobs.service';

type IdArgs = AuthedArgs<{ id: string }>;
const idOf = async (params: IdArgs['params']) => (await parseParams(params, jobIdParamsSchema)).id;

export const jobsController = {
  list: async ({ req }: AuthedArgs<unknown>) => {
    const { items, meta } = await jobsService.list(parseQuery(req, jobListQuerySchema));
    return ok(items, { meta });
  },
  get: async ({ params }: IdArgs) => ok(await jobsService.get(await idOf(params))),
  create: async ({ req, user, ip }: AuthedArgs<unknown>) =>
    created(await jobsService.enqueue(await parseBody(req, enqueueJobSchema), user, ip)),
  update: async ({ req, params, user, ip }: IdArgs) =>
    ok(
      await jobsService.setPriority(
        await idOf(params),
        (await parseBody(req, updateJobSchema)).priority,
        user,
        ip,
      ),
    ),
  cancel: async ({ params, user, ip }: IdArgs) => ok(await jobsService.cancel(await idOf(params), user, ip)),
  pause: async ({ params, user, ip }: IdArgs) => ok(await jobsService.pause(await idOf(params), user, ip)),
  resume: async ({ params, user, ip }: IdArgs) => ok(await jobsService.resume(await idOf(params), user, ip)),
  requeue: async ({ params, user, ip }: IdArgs) =>
    created(await jobsService.requeue(await idOf(params), user, ip)),
  remove: async ({ params, user, ip }: IdArgs) => {
    await jobsService.delete(await idOf(params), user, ip);
    return noContent();
  },
  counts: async () => ok(await jobsService.counts()),
};
