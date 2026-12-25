'use client';

import { cn } from 'cn';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import type { ListFilter } from '../lists.schema';

interface Selection {
  ids: number[];
  selected: number[];
  /** How many lists match the search and filters (all pages). */
  total: number;
  /** The search and filters, sent instead of ids while `allMatching` is on. */
  filter: ListFilter;
  /** Every list matching the filters is selected, not only the ticked rows of this page. */
  allMatching: boolean;
  toggle: (id: number) => void;
  setAll: (on: boolean) => void;
  selectAllMatching: () => void;
  clear: () => void;
}

const SelectionContext = createContext<Selection | null>(null);

export function useListSelection(): Selection {
  const ctx = use(SelectionContext);
  if (!ctx) throw new Error('useListSelection must be used inside <ListSelectionProvider>');
  return ctx;
}

/**
 * Which rows of the lists table are ticked. The selection starts over when the visible ids change (another
 * page, other filters). While rows are ticked the provider leaves room under the table for the floating bulk bar.
 */
export function ListSelectionProvider({
  ids,
  total,
  filter,
  children,
}: {
  ids: number[];
  total: number;
  filter: ListFilter;
  children: ReactNode;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [allMatching, setAllMatching] = useState(false);
  const idsKey = `${ids.join(',')}|${JSON.stringify(filter)}`;
  const [seenKey, setSeenKey] = useState(idsKey);
  if (idsKey !== seenKey) {
    setSeenKey(idsKey);
    setSelected([]);
    setAllMatching(false);
  }
  const toggle = useCallback((id: number) => {
    setAllMatching(false);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }, []);
  const setAll = useCallback(
    (on: boolean) => {
      setAllMatching(false);
      setSelected(on ? ids : []);
    },
    [ids],
  );
  const selectAllMatching = useCallback(() => {
    setSelected(ids);
    setAllMatching(true);
  }, [ids]);
  const clear = useCallback(() => {
    setAllMatching(false);
    setSelected([]);
  }, []);
  const value = useMemo(
    () => ({ ids, selected, total, filter, allMatching, toggle, setAll, selectAllMatching, clear }),
    [ids, selected, total, filter, allMatching, toggle, setAll, selectAllMatching, clear],
  );
  return (
    <SelectionContext value={value}>
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col transition-[padding] duration-200 ease-out',
          selected.length > 0 && 'pb-28 md:pb-16', // the bar wraps onto more rows on a phone
        )}
      >
        {children}
      </div>
    </SelectionContext>
  );
}

/** The header checkbox: ticks every row of the page; "mixed" while only some are ticked. */
export function SelectAllCheckbox() {
  const { ids, selected, setAll } = useListSelection();
  const ref = useRef<HTMLInputElement>(null);
  const all = ids.length > 0 && selected.length === ids.length;
  const some = selected.length > 0 && !all;
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = some;
  }, [some]);
  return (
    <Checkbox
      ref={ref}
      aria-label="Select all lists on this page"
      checked={all}
      onChange={(e) => setAll(e.target.checked)}
      className="indeterminate:border-primary indeterminate:bg-primary"
    />
  );
}

export function RowCheckbox({ id, name }: { id: number; name: string }) {
  const { selected, toggle } = useListSelection();
  return (
    <Checkbox aria-label={`Select ${name}`} checked={selected.includes(id)} onChange={() => toggle(id)} />
  );
}
