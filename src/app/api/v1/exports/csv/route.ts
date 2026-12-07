import type { NextRequest } from 'next/server';
import { exportsController } from '@/modules/exports/exports.controller';
import { handle } from '@/server/http/handle';

const csv = handle(exportsController.csv, 'user');

/** What the export page shows for each failure (a short code travels in the URL, never free text). */
const FAILURE: Record<string, string> = {
  NOT_FOUND: 'empty',
  VALIDATION_ERROR: 'invalid',
  BAD_REQUEST: 'invalid',
};

/**
 * The export dialog is a plain browser navigation, so a failure (empty category, bad filter, expired session) would
 * show the API's JSON. For those requests it becomes a redirect back to the emails page with a readable message. API
 * clients (no `Accept: text/html`) still get the JSON envelope. The Location is relative, so it works behind a proxy.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<Record<string, never>> }) {
  const res = await csv(req, ctx);
  if (res.ok || !(req.headers.get('accept') ?? '').includes('text/html')) return res;
  const body = (await res
    .clone()
    .json()
    .catch(() => null)) as { error?: { code?: string } } | null;
  const code = body?.error?.code ?? '';
  const location =
    code === 'UNAUTHORIZED' ? '/login?expired=1' : `/dashboard/emails?error=${FAILURE[code] ?? 'failed'}`;
  return new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store' } });
}
