'use server';

import { refresh } from 'next/cache';
import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import { updateConfigSchema } from './config.schema';
import type { ScraperConfigDto } from './config.types';

export async function updateConfigAction(input: unknown): Promise<ActionResult<ScraperConfigDto>> {
  return runAction(updateConfigSchema, input, async (body) => {
    await actionUser(true);
    const { data } = await api<ScraperConfigDto>('/config', { method: 'PUT', body });
    refresh();
    return { data, message: 'Configuration saved. New jobs use it; running jobs keep their settings.' };
  });
}
