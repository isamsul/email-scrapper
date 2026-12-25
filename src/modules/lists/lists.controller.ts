import 'server-only';
import type { AuthedArgs } from '@/server/http/handle';
import { AppError } from '@/server/errors';
import { parseBody, parseParams, parseQuery } from '@/server/http/parse';
import { created, noContent, ok } from '@/server/http/response';
import {
  bulkActionSchema,
  bulkCategorySchema,
  bulkDeleteSchema,
  emailListQuerySchema,
  importOptionsSchema,
  listIdParamsSchema,
  listListQuerySchema,
  siteListQuerySchema,
} from './lists.schema';
import { listsService } from './lists.service';

type IdArgs = AuthedArgs<{ id: string }>;
const idOf = async (params: IdArgs['params']) => (await parseParams(params, listIdParamsSchema)).id;
const MAX_REQUEST_BYTES = 25 * 1024 * 1024; // matches serverActions.bodySizeLimit and proxyClientMaxBodySize

export const listsController = {
  list: async ({ req }: AuthedArgs<unknown>) => {
    const { items, meta } = await listsService.list(parseQuery(req, listListQuerySchema));
    return ok(items, { meta });
  },
  get: async ({ params }: IdArgs) => ok(await listsService.get(await idOf(params))),
  sites: async ({ req, params }: IdArgs) => {
    const { items, meta } = await listsService.sites(
      await idOf(params),
      parseQuery(req, siteListQuerySchema),
    );
    return ok(items, { meta });
  },
  emails: async ({ req, params }: IdArgs) => {
    const { items, meta } = await listsService.emails(
      await idOf(params),
      parseQuery(req, emailListQuerySchema),
    );
    return ok(items, { meta });
  },
  /** multipart/form-data: `files` (one or more CSVs) plus the import options. */
  import: async ({ req, user, ip }: AuthedArgs<unknown>) => {
    if (!(req.headers.get('content-type') ?? '').includes('multipart/form-data'))
      throw AppError.badRequest('Expected multipart/form-data.');
    if (Number(req.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES)
      throw AppError.tooLarge('The upload is too large (25 MB at most per request).');
    const form = await req.formData();
    const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
    const fields = Object.fromEntries(
      [...form.entries()].filter(([k, v]) => k !== 'files' && typeof v === 'string'),
    );
    return created(await listsService.import(files, importOptionsSchema.parse(fields), user, ip));
  },
  bulk: async ({ req, user, ip }: AuthedArgs<unknown>) => {
    const { ids, filter, action } = await parseBody(req, bulkActionSchema);
    return ok(await listsService.bulk({ ids, filter }, action, user, ip));
  },
  bulkCategory: async ({ req, user, ip }: AuthedArgs<unknown>) => {
    const { ids, filter, categoryId } = await parseBody(req, bulkCategorySchema);
    return ok(await listsService.bulkCategory({ ids, filter }, categoryId, user, ip));
  },
  bulkDelete: async ({ req, user, ip }: AuthedArgs<unknown>) => {
    const { ids, filter } = await parseBody(req, bulkDeleteSchema);
    return ok(await listsService.bulkDelete({ ids, filter }, user, ip));
  },
  remove: async ({ params, user, ip }: IdArgs) => {
    await listsService.delete(await idOf(params), user, ip);
    return noContent();
  },
};
