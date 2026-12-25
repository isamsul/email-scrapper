'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import { enqueueJobSchema, jobIdParamsSchema } from './jobs.schema';
import type { JobDto } from './jobs.types';

export async function cancelJobAction(id: number): Promise<ActionResult<JobDto>> {
  return runAction(jobIdParamsSchema, { id }, async ({ id: jobId }) => {
    await actionUser();
    const { data } = await api<JobDto>(`/jobs/${jobId}/cancel`, { method: 'POST' });
    refresh();
    return { data, message: 'Job cancelled.' };
  });
}

export async function pauseJobAction(id: number): Promise<ActionResult<JobDto>> {
  return runAction(jobIdParamsSchema, { id }, async ({ id: jobId }) => {
    await actionUser();
    const { data } = await api<JobDto>(`/jobs/${jobId}/pause`, { method: 'POST' });
    refresh();
    return { data, message: 'Job paused.' };
  });
}

export async function resumeJobAction(id: number): Promise<ActionResult<JobDto>> {
  return runAction(jobIdParamsSchema, { id }, async ({ id: jobId }) => {
    await actionUser();
    const { data } = await api<JobDto>(`/jobs/${jobId}/resume`, { method: 'POST' });
    refresh();
    return { data, message: 'Job resumed.' };
  });
}

export async function requeueJobAction(id: number): Promise<ActionResult<JobDto>> {
  return runAction(jobIdParamsSchema, { id }, async ({ id: jobId }) => {
    await actionUser();
    const { data } = await api<JobDto>(`/jobs/${jobId}/requeue`, { method: 'POST' });
    refresh();
    return { data, message: 'Job queued again.' };
  });
}

/** Queues a job that crawls only the list's worker-crashed sites. */
export async function retryCrashedAction(listId: number): Promise<ActionResult<JobDto>> {
  return runAction(enqueueJobSchema, { listId, kind: 'RETRY_CRASHED' }, async (body) => {
    await actionUser();
    const { data } = await api<JobDto>('/jobs', { method: 'POST', body });
    refresh();
    return { data, message: 'Job queued.' };
  });
}

export async function deleteJobAction(id: number): Promise<ActionResult<null>> {
  return runAction(jobIdParamsSchema, { id }, async ({ id: jobId }) => {
    await actionUser(true);
    await api(`/jobs/${jobId}`, { method: 'DELETE' });
    refresh();
    return { data: null, message: 'Job deleted.' };
  });
}

const prioritySchema = jobIdParamsSchema.extend({ priority: z.coerce.number().int().min(-10).max(10) });

export async function setJobPriorityAction(id: number, priority: number): Promise<ActionResult<JobDto>> {
  return runAction(prioritySchema, { id, priority }, async ({ id: jobId, priority: p }) => {
    await actionUser();
    const { data } = await api<JobDto>(`/jobs/${jobId}`, { method: 'PATCH', body: { priority: p } });
    refresh();
    return { data, message: 'Priority changed.' };
  });
}
