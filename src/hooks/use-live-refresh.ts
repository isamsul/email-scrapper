'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

interface Change {
  listId?: number;
  jobId?: number;
}

/**
 * Re-renders the page's Server Components when the worker reports a change (SSE from /api/v1/events). The
 * event carries only ids; all data is read again on the server. Refreshes are throttled and skipped while
 * the tab is hidden; `match` limits them to relevant changes.
 */
export function useLiveRefresh(match?: (c: Change) => boolean, minIntervalMs = 1500): void {
  const router = useRouter();
  const matchRef = useRef(match);
  useEffect(() => {
    matchRef.current = match;
  });

  useEffect(() => {
    let last = 0;
    let pending: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (document.hidden) return;
      const wait = last + minIntervalMs - Date.now();
      clearTimeout(pending);
      if (wait > 0) pending = setTimeout(refresh, wait);
      else {
        last = Date.now();
        router.refresh();
      }
    };
    const es = new EventSource('/api/v1/events');
    es.addEventListener('change', (e) => {
      let c: Change = {};
      try {
        c = JSON.parse((e as MessageEvent<string>).data) as Change;
      } catch {
        /* a bare ping */
      }
      if (!matchRef.current || matchRef.current(c)) refresh();
    });
    const onVisible = () => !document.hidden && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(pending);
      es.close();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [router, minIntervalMs]);
}
