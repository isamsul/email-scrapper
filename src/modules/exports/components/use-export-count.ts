'use client';

import { useEffect, useState } from 'react';
import { countExportAction } from '../exports.actions';
import type { ExportParams } from '../exports.schema';

const DELAY_MS = 400;

export type CountState = { rows: number; lists: number } | { error: string } | null;

/**
 * How many rows an export with these options has. It asks the server a moment after the last change; `pending`
 * is true from a change until its answer arrives, and the previous answer stays in `value` meanwhile.
 */
export function useExportCount(
  params: ExportParams,
  enabled: boolean,
): { value: CountState; pending: boolean } {
  const key = JSON.stringify(params);
  const [result, setResult] = useState<{ key: string; value: CountState } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const timer = setTimeout(async () => {
      const res = await countExportAction(JSON.parse(key) as ExportParams);
      if (!current) return;
      const value: CountState = res.ok
        ? res.data
        : { error: Object.values(res.error.fieldErrors ?? {}).flat()[0] ?? res.error.message };
      setResult({ key, value });
    }, DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key, enabled]);

  return { value: result?.value ?? null, pending: result?.key !== key };
}
