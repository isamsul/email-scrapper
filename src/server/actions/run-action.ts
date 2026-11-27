import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import type { z } from 'zod';
import { normalizeError } from '@/server/errors';
import { logger } from '@/server/logger';
import type { ActionResult } from './result';

/**
 * Runs a Server Action body: validates the input with the shared Zod schema, calls `fn` (which reaches the API
 * through the API client) and turns any failure into an ActionResult the form can show. Next.js control flow
 * (redirect(), notFound()) passes through.
 */
export async function runAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  fn: (data: z.infer<S>) => Promise<{ data: T; message?: string }>,
): Promise<ActionResult<T>> {
  try {
    const parsed = schema.parse(input);
    const { data, message } = await fn(parsed);
    return { ok: true, data, message };
  } catch (err) {
    unstable_rethrow(err);
    const e = normalizeError(err);
    if (e.status >= 500) logger.error({ err: e.cause ?? err }, 'server action failed');
    return { ok: false, error: { code: e.code, message: e.message, fieldErrors: e.fieldErrors } };
  }
}
