'use client';

import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

/** How many table navigations are pending right now, with the listeners that redraw the progress bar. */
interface PendingStore {
  add: () => () => void;
  subscribe: (listener: () => void) => () => void;
  active: () => boolean;
}

function createStore(): PendingStore {
  let count = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  return {
    add: () => {
      count += 1;
      emit();
      let done = false;
      return () => {
        if (done) return;
        done = true;
        count -= 1;
        emit();
      };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    active: () => count > 0,
  };
}

const PendingContext = createContext<PendingStore | null>(null);

/** Holds the dashboard's "a table is loading" signal, which the top bar's progress line shows. */
export function NavigationProgressProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createStore);
  return <PendingContext value={store}>{children}</PendingContext>;
}

/**
 * Reports a pending navigation (a transition or a link's `useLinkStatus`) while `pending` is true. Overlapping
 * navigations are counted, so the bar stays until the last one lands. Outside the provider it does nothing.
 */
export function usePendingSignal(pending: boolean) {
  const store = use(PendingContext);
  useEffect(() => (pending && store ? store.add() : undefined), [pending, store]);
}

const noop = () => () => {};
const idle = () => false;

/** True while any reported navigation is pending. */
export function useNavigationPending(): boolean {
  const store = use(PendingContext);
  return useSyncExternalStore(store?.subscribe ?? noop, store?.active ?? idle, idle);
}
