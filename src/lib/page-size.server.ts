import 'server-only';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { pageSize } from './page-size';

/**
 * Rows per page for a table: the URL's `limit`, else the remembered choice (cookie), else `fallback`. Reading the
 * cookie makes the render request-time; `connection()` says so first, so the time-based values rendered after it
 * (relative dates) are not treated as prerendered.
 */
export async function readPageSize(
  table: string,
  params: Record<string, string>,
  fallback: number,
): Promise<number> {
  await connection();
  return pageSize(table, params, await cookies(), fallback);
}
