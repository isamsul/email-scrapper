'use client';

import { cn } from 'cn';
import { Check, Minus, Plus, Search } from 'lucide-react';
import { useEffect, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import { Button } from './button';
import type { SelectOption } from './select';

/** The row index of "Select all", above the options (which start at 0). */
export const SELECT_ALL = -1;

const rowClass = 'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm';

interface ComboboxPopupProps {
  baseId: string;
  style?: CSSProperties;
  popupRef: RefObject<HTMLDivElement | null>;
  searchRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQueryChange: (query: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  /** The options that match the query. */
  options: SelectOption<string>[];
  isSelected: (value: string) => boolean;
  /** Several options can be chosen: a check square leads each row and a footer counts the chosen ones. */
  multiple?: boolean;
  /** Shows "Select all" as the first row: how many options it covers and how many of them are chosen. */
  selectAll?: { count: number; picked: number; matching: boolean };
  selectedCount?: number;
  onClear?: () => void;
  active: number;
  onActive: (index: number) => void;
  onPick: (index: number) => void;
  searchPlaceholder: string;
  emptyText: string;
  /** Set when the query may be turned into a new option; the button then appears in the empty state. */
  createLabel?: string;
  creating: boolean;
  onCreate: () => void;
}

function CheckSquare({ state }: { state: 'on' | 'some' | 'off' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-sm border transition-colors duration-150',
        state === 'off' ? 'border-input bg-surface' : 'border-primary bg-primary text-primary-foreground',
      )}
    >
      {state === 'on' && <Check className="size-3" />}
      {state === 'some' && <Minus className="size-3" />}
    </span>
  );
}

/** The popup of a Combobox: the search field, the matching options, or the empty state with its create button. */
export function ComboboxPopup({
  baseId,
  style,
  popupRef,
  searchRef,
  query,
  onQueryChange,
  onKeyDown,
  options,
  isSelected,
  multiple,
  selectAll,
  selectedCount = 0,
  onClear,
  active,
  onActive,
  onPick,
  searchPlaceholder,
  emptyText,
  createLabel,
  creating,
  onCreate,
}: ComboboxPopupProps) {
  const rowId = (i: number) => `${baseId}-opt-${i === SELECT_ALL ? 'all' : i}`;
  const activeId = rowId(active);
  // Keep the active option in view while the arrow keys move through a long list.
  useEffect(() => {
    document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);
  return (
    <div
      ref={popupRef}
      style={style}
      className="z-40 rounded-md border bg-surface-raised shadow-md motion-safe:animate-scale-in"
    >
      <div className="relative border-b p-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          ref={searchRef}
          type="search"
          role="searchbox"
          aria-label="Search"
          aria-controls={`${baseId}-list`}
          aria-activedescendant={options.length ? activeId : undefined}
          autoComplete="off"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={searchPlaceholder}
          className="h-8 w-full rounded-sm bg-transparent pr-2 pl-8 text-sm text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>
      {options.length ? (
        <ul
          id={`${baseId}-list`}
          role="listbox"
          aria-multiselectable={multiple || undefined}
          className="max-h-56 overflow-auto p-1"
        >
          {selectAll && (
            <li
              id={rowId(SELECT_ALL)}
              role="option"
              aria-selected={selectAll.picked === selectAll.count}
              onPointerEnter={() => onActive(SELECT_ALL)}
              onClick={() => onPick(SELECT_ALL)}
              className={cn(rowClass, 'font-medium', active === SELECT_ALL && 'bg-muted')}
            >
              <CheckSquare
                state={selectAll.picked === selectAll.count ? 'on' : selectAll.picked ? 'some' : 'off'}
              />
              <span className="min-w-0 flex-1 truncate tabular">
                {selectAll.picked === selectAll.count ? 'Deselect all' : 'Select all'}
                {selectAll.matching && ' matching'} ({selectAll.count})
              </span>
            </li>
          )}
          {options.map((o, i) => (
            <li
              key={o.value}
              id={rowId(i)}
              role="option"
              aria-selected={isSelected(o.value)}
              aria-disabled={o.disabled || undefined}
              onPointerEnter={() => onActive(i)}
              onClick={() => onPick(i)}
              className={cn(
                rowClass,
                i === active && 'bg-muted',
                o.disabled && 'cursor-not-allowed opacity-50',
              )}
            >
              {multiple && <CheckSquare state={isSelected(o.value) ? 'on' : 'off'} />}
              {/* A long name wraps instead of being cut: the popup is only as wide as its field. */}
              <span className="min-w-0 flex-1 wrap-anywhere">{o.label}</span>
              {!multiple && isSelected(o.value) && (
                <Check aria-hidden className="size-4 shrink-0 text-primary" />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div id={`${baseId}-list`} role="status" className="grid gap-2 p-3 text-sm">
          <p className="text-muted-foreground">{emptyText}</p>
          {createLabel && (
            <Button
              variant="outline"
              size="sm"
              loading={creating}
              onClick={onCreate}
              className="justify-start"
            >
              <Plus aria-hidden />
              <span className="truncate">{createLabel}</span>
            </Button>
          )}
        </div>
      )}
      {multiple && selectedCount > 0 && (
        <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
          <span className="tabular">{selectedCount} selected</span>
          <button
            type="button"
            onClick={onClear}
            className="rounded-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
