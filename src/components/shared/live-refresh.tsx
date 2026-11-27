'use client';

import { useLiveRefresh } from '@/hooks/use-live-refresh';

/** Re-renders this page from the server when the worker reports progress (only for `listId` when given). */
export function LiveRefresh({ listId }: { listId?: number }) {
  useLiveRefresh(listId ? (c) => !c.listId || c.listId === listId : undefined);
  return null;
}
