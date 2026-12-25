'use client';

import { cn } from 'cn';
import { ChevronDown } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { anchorBelow, useCloseOnViewportChange } from '@/hooks/use-anchored-position';
import { ComboboxPopup, SELECT_ALL } from './combobox-popup';
import { inputClass } from './input';
import type { SelectOption } from './select';

const POPUP_HEIGHT = 340; // search field + max-h-56 list + footer

interface MultiComboboxProps {
  id?: string;
  values: string[];
  onValuesChange: (values: string[]) => void;
  options: SelectOption<string>[];
  /** Shown while nothing is chosen, e.g. "All categories". */
  placeholder: string;
  /** Plural noun for the trigger when several are chosen: "3 categories". */
  noun: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  'aria-describedby'?: string;
}

/** What the trigger says: the placeholder, the one chosen label, or "3 categories". */
function summaryOf(values: string[], options: SelectOption<string>[], placeholder: string, noun: string) {
  if (values.length > 1) return `${values.length} ${noun}`;
  return options.find((o) => o.value === values[0])?.label ?? placeholder;
}

/**
 * A multi-select with a search field. Opening it focuses the search field; clicking an option or pressing Enter
 * toggles it and keeps the list open, Esc closes. The first row selects or deselects every option shown, so with a
 * search only the matches. The trigger names the choice: the placeholder, the one chosen label, or "3 categories".
 */
export function MultiCombobox({
  id,
  values,
  onValuesChange,
  options,
  placeholder,
  noun,
  searchPlaceholder = 'Search…',
  emptyText = 'Nothing found.',
  disabled,
  className,
  ...aria
}: MultiComboboxProps) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [style, setStyle] = useState<CSSProperties>();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const needle = query.trim().toLowerCase();
  const shown = needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;
  const chosen = new Set(values);
  const pickable = shown.filter((o) => !o.disabled).map((o) => o.value);
  const first = pickable.length > 1 ? SELECT_ALL : 0; // the first row the arrow keys reach
  const pickedShown = pickable.filter((v) => chosen.has(v)).length;
  const summary = summaryOf(values, options, placeholder, noun);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    setQuery('');
    if (refocus) buttonRef.current?.focus();
  }, []);
  const closeQuietly = useCallback(() => close(), [close]);
  useCloseOnViewportChange(open, closeQuietly, popupRef);

  const openList = () => {
    if (buttonRef.current) setStyle(anchorBelow(buttonRef.current, POPUP_HEIGHT));
    setActive(0);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, close]);

  const toggleAll = () => {
    const picked = new Set(pickable);
    onValuesChange(
      pickedShown === pickable.length
        ? values.filter((v) => !picked.has(v))
        : [...values, ...pickable.filter((v) => !chosen.has(v))],
    );
    searchRef.current?.focus({ preventScroll: true });
  };

  const toggle = (i: number) => {
    if (i === SELECT_ALL) return toggleAll();
    const o = shown[i];
    if (!o || o.disabled) return;
    onValuesChange(chosen.has(o.value) ? values.filter((v) => v !== o.value) : [...values, o.value]);
    searchRef.current?.focus({ preventScroll: true });
  };

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const rows = shown.length - first;
      if (shown.length)
        setActive((a) => ((a - first + (e.key === 'ArrowDown' ? 1 : -1) + rows) % rows) + first);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      toggle(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') close();
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={buttonRef}
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${baseId}-list`}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !open) {
            e.preventDefault();
            openList();
          }
        }}
        className={cn(inputClass, 'cursor-pointer items-center justify-between gap-2 text-left')}
        {...aria}
      >
        <span className="truncate" title={summary}>
          {summary}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-150',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && (
        <ComboboxPopup
          baseId={baseId}
          style={style}
          popupRef={popupRef}
          searchRef={searchRef}
          query={query}
          onQueryChange={(q) => {
            setQuery(q);
            setActive(0);
          }}
          onKeyDown={onSearchKey}
          options={shown}
          isSelected={(v) => chosen.has(v)}
          multiple
          selectAll={
            first === SELECT_ALL
              ? { count: pickable.length, picked: pickedShown, matching: !!needle }
              : undefined
          }
          selectedCount={values.length}
          onClear={() => onValuesChange([])}
          active={active}
          onActive={setActive}
          onPick={toggle}
          searchPlaceholder={searchPlaceholder}
          emptyText={emptyText}
          creating={false}
          onCreate={() => undefined}
        />
      )}
    </div>
  );
}
