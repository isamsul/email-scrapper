'use client';

import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useTransition } from 'react';
import { hrefWith } from '@/lib/search-params';
import { usePendingSignal } from '@/providers/navigation-progress-provider';
import type { ExportParams } from '../exports.schema';
import { FILTER_KEYS } from './export-params';

const PATH = '/dashboard/emails';
const DEBOUNCE_MS = 350; // the filter bar's pause after typing

/** The filters as the table's URL spells them: trimmed, empty ones left out, `unique` only when it is off. */
function tableFilters(p: ExportParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of FILTER_KEYS) {
    const v = p[k]?.trim();
    if (!v || (k === 'unique' && v !== '0')) continue;
    out[k] = v;
  }
  return out;
}

const keyOf = (r: Record<string, string>) => new URLSearchParams(r).toString();

/**
 * While the export dialog is open, its filter options (not the columns) also drive the Emails table behind it:
 * a moment after the last change the table's URL follows them, back on page 1 with its sort and page size kept.
 * `current` is the URL's filters, which the server sends again after each navigation, so nothing repeats once
 * the table has caught up. `flush` applies a change still waiting for its pause (when the dialog closes).
 */
export function useTableSync(
  draft: ExportParams,
  current: ExportParams,
  keep: Record<string, string | undefined>,
  enabled: boolean,
): { flush: () => void } {
  const router = useRouter();
  const [pending, start] = useTransition();
  usePendingSignal(pending);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const wantedKey = keyOf(tableFilters(draft));
  const currentKey = keyOf(tableFilters(current));
  const keepKey = keyOf(
    Object.fromEntries(Object.entries(keep).filter(([, v]) => v)) as Record<string, string>,
  );

  const apply = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const href = hrefWith(
      PATH,
      Object.fromEntries(new URLSearchParams(keepKey)),
      Object.fromEntries(new URLSearchParams(wantedKey)),
    );
    start(() => router.replace(href as Route, { scroll: false }));
  }, [keepKey, wantedKey, router]);

  useEffect(() => {
    if (!enabled || wantedKey === currentKey) return;
    timer.current = setTimeout(apply, DEBOUNCE_MS);
    return () => clearTimeout(timer.current);
  }, [enabled, wantedKey, currentKey, apply]);

  const flush = useCallback(() => {
    if (wantedKey !== currentKey) apply();
  }, [wantedKey, currentKey, apply]);

  return { flush };
}
