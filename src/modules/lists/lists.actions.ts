'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { enqueueJobSchema } from '@/modules/jobs/jobs.schema';
import type { JobDto } from '@/modules/jobs/jobs.types';
import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { AppError } from '@/server/errors';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import {
  bulkActionSchema,
  bulkCategorySchema,
  bulkDeleteSchema,
  importOptionsSchema,
  listIdParamsSchema,
  uploadFilesSchema,
} from './lists.schema';
import type { BulkResult, ImportFileReport } from './lists.types';

const uploadSchema = z.instanceof(FormData);

/** Uploads CSV lists (multipart, straight through to POST /lists/import). */
export async function importListsAction(form: FormData): Promise<ActionResult<ImportFileReport[]>> {
  return runAction(uploadSchema, form, async (fd) => {
    await actionUser();
    uploadFilesSchema.parse(fd.getAll('files'));
    importOptionsSchema.parse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== 'files')));
    const { data } = await api<ImportFileReport[]>('/lists/import', { method: 'POST', form: fd });
    refresh();
    const queued = data.filter((r) => r.jobId).length;
    return { data, message: `${data.length} file(s) imported, ${queued} job(s) queued.` };
  });
}

/** Queues a scrape, retry or rebuild job for a list. */
export async function enqueueJobAction(
  input: z.input<typeof enqueueJobSchema>,
): Promise<ActionResult<JobDto>> {
  return runAction(enqueueJobSchema, input, async (body) => {
    await actionUser();
    const { data } = await api<JobDto>('/jobs', { method: 'POST', body });
    refresh();
    return { data, message: 'Job queued.' };
  });
}

export async function deleteListAction(id: number): Promise<ActionResult<null>> {
  return runAction(listIdParamsSchema, { id }, async ({ id: listId }) => {
    await actionUser(true);
    await api(`/lists/${listId}`, { method: 'DELETE' });
    refresh();
    return { data: null, message: 'List deleted.' };
  });
}

/** "4 lists queued · 2 skipped: no failed sites"; nothing done at all is an error. */
function bulkMessage(verb: string, r: BulkResult): string {
  const reasons = [...new Set(r.skipped.map((s) => s.reason))].join('; ');
  const done = `${r.done} ${r.done === 1 ? 'list' : 'lists'} ${verb}`;
  if (!r.skipped.length) return done;
  if (!r.done) throw AppError.conflict(`Nothing ${verb}: ${reasons}.`);
  return `${done} · ${r.skipped.length} skipped: ${reasons}`;
}

/** Runs one action (scrape, retry, rebuild, cancel…) for several lists. */
export async function bulkListAction(
  input: z.input<typeof bulkActionSchema>,
): Promise<ActionResult<BulkResult>> {
  return runAction(bulkActionSchema, input, async (body) => {
    await actionUser();
    const { data } = await api<BulkResult>('/lists/bulk', { method: 'POST', body });
    refresh();
    return { data, message: bulkMessage(body.action === 'cancel' ? 'stopped' : 'queued', data) };
  });
}

/** Moves several lists to another category. */
export async function bulkCategoryAction(
  input: z.input<typeof bulkCategorySchema>,
): Promise<ActionResult<BulkResult>> {
  return runAction(bulkCategorySchema, input, async (body) => {
    await actionUser();
    const { data } = await api<BulkResult>('/lists/bulk-category', { method: 'POST', body });
    refresh();
    return { data, message: bulkMessage('moved', data) };
  });
}

/** Deletes several lists with their results (admins only). */
export async function bulkDeleteListsAction(
  input: z.input<typeof bulkDeleteSchema>,
): Promise<ActionResult<BulkResult>> {
  return runAction(bulkDeleteSchema, input, async (body) => {
    await actionUser(true);
    const { data } = await api<BulkResult>('/lists/bulk-delete', { method: 'POST', body });
    refresh();
    return { data, message: bulkMessage('deleted', data) };
  });
}
