'use client';

import { Button } from '@/components/ui/button';
import { useListSelection } from './list-selection';

/**
 * Next to the count in the bulk bar: whenever rows are ticked and more lists match the filters, offers to take all
 * of them; while they are all taken, offers to go back to this page's rows.
 */
export function SelectMatching() {
  const { selected, total, allMatching, selectAllMatching, setAll } = useListSelection();
  if (allMatching) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
        Only this page
      </Button>
    );
  }
  if (total <= selected.length) return null;
  return (
    <Button size="sm" variant="ghost" className="text-primary" onClick={selectAllMatching}>
      Select all {total.toLocaleString()} matching
    </Button>
  );
}

/** The bar's "12 selected" text. */
export function SelectedCount() {
  const { selected, total, allMatching } = useListSelection();
  const n = allMatching ? total : selected.length;
  return (
    <span className="flex items-center gap-1 pr-1 pl-2 text-sm whitespace-nowrap">
      {allMatching && 'All '}
      <strong className="font-semibold tabular">{n.toLocaleString()}</strong> selected
    </span>
  );
}
