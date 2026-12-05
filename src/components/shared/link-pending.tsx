'use client';

import { useLinkStatus } from 'next/link';
import { usePendingSignal } from '@/providers/navigation-progress-provider';

/**
 * Put inside a `<Link>` that changes a table (sort, page, filter, tab): while the navigation it started is
 * pending, the top bar shows its progress line. Renders nothing, so server-rendered links stay server-rendered.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  usePendingSignal(pending);
  return null;
}
