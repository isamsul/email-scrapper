'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import { jobIdParamsSchema } from './jobs.schema';
import type { JobDto } from './jobs.types';

export async function cancelJobAction(id: number): Promise<ActionResult<JobDto>> {
  return runAction(jobIdParamsSchema, { id }, async ({ id: jobId }) => {
    await actionUser();
    const { data } = await api<JobDto>(`/jobs/${jobId}/cancel`, { method: 'POST' });
    refresh();
    return { data, message: 'Job cancelled.' };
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

const prioritySchema = jobIdParamsSchema.extend({ priority: z.coerce.number().int().min(-10).max(10) });

export async function setJobPriorityAction(id: number, priority: number): Promise<ActionResult<JobDto>> {
  return runAction(prioritySchema, { id, priority }, async ({ id: jobId, priority: p }) => {
    await actionUser();
    const { data } = await api<JobDto>(`/jobs/${jobId}`, { method: 'PATCH', body: { priority: p } });
    refresh();
    return { data, message: 'Priority changed.' };
  });
}
