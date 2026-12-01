'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { enqueueJobSchema } from '@/modules/jobs/jobs.schema';
import type { JobDto } from '@/modules/jobs/jobs.types';
import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import { importOptionsSchema, listIdParamsSchema, uploadFilesSchema } from './lists.schema';
import type { ImportFileReport } from './lists.types';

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
