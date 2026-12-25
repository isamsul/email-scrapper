import 'server-only';
import type { AuthedArgs } from '@/server/http/handle';
import { parseQuery } from '@/server/http/parse';
import { ok } from '@/server/http/response';
import type { ExportFormat } from './exports.filename';
import { emailFilterSchema, emailListQuerySchema, exportQuerySchema } from './exports.schema';
import { exportsService } from './exports.service';

const CONTENT_TYPE: Record<ExportFormat, string> = { csv: 'text/csv; charset=utf-8', zip: 'application/zip' };

/** A download (a plain link), streamed in batches, never buffered whole. */
const download =
  (format: ExportFormat) =>
  async ({ req, user, ip }: AuthedArgs<unknown>) => {
    const query = parseQuery(req, exportQuerySchema);
    const { stream, fileName } = await exportsService.download(format, query, user, ip);
    return new Response(stream, {
      headers: {
        'content-type': CONTENT_TYPE[format],
        'content-disposition': `attachment; filename="${fileName}"`,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  };

export const exportsController = {
  /** Every row in one CSV. */
  csv: download('csv'),
  /** One CSV per category, in a ZIP. */
  zip: download('zip'),
  emails: async ({ req }: AuthedArgs<unknown>) => {
    const { items, meta } = await exportsService.emails(parseQuery(req, emailListQuerySchema));
    return ok(items, { meta });
  },
  count: async ({ req }: AuthedArgs<unknown>) =>
    ok(await exportsService.count(parseQuery(req, emailFilterSchema))),
  lists: async () => ok(await exportsService.listOptions()),
};
