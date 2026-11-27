import 'server-only';
import type { AuthedArgs } from '@/server/http/handle';
import { parseQuery } from '@/server/http/parse';
import { exportQuerySchema } from './exports.schema';
import { exportsService } from './exports.service';

export const exportsController = {
  /** A download (a plain link): `text/csv` streamed in batches, never buffered whole. */
  csv: async ({ req, user, ip }: AuthedArgs<unknown>) => {
    const { stream, fileName } = await exportsService.csv(parseQuery(req, exportQuerySchema), user, ip);
    return new Response(stream, {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="${fileName}"`,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  },
};
