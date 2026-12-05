'use server';

import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import { exportParamsSchema, type ExportParams } from './exports.schema';
import type { ExportCountDto } from './exports.types';

/** How many emails an export with these options has (the dialog shows it before the download). */
export async function countExportAction(input: ExportParams): Promise<ActionResult<ExportCountDto>> {
  return runAction(exportParamsSchema, input, async (query) => {
    await actionUser();
    const { data } = await api<ExportCountDto>('/exports/count', { query });
    return { data };
  });
}
