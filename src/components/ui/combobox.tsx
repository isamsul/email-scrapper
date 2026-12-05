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
import { ComboboxPopup } from './combobox-popup';
import { inputClass } from './input';
import type { SelectOption } from './select';

const POPUP_HEIGHT = 300; // search field + max-h-56 list

interface ComboboxProps {
  id?: string;
  value: string | undefined;
  onValueChange: (value: string) => void;
  options: SelectOption<string>[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  'aria-describedby'?: string;
  /**
   * Lets the query become a new option. It resolves to the value of the option it created (the caller has added
   * it to `options`) or to null when nothing was created, e.g. because of an error it has already reported.
   */
  onCreate?: (query: string) => Promise<string | null>;
  createLabel?: (query: string) => string;
}

/**
 * A single-select with a search field (WAI-ARIA combobox + listbox). Opening it focuses the search field; arrow
 * keys move, Enter picks, Esc closes. With no match it can offer to create the typed text as a new option.
 */
export function Combobox({
  id,
  value,
  onValueChange,
  options,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'Nothing found.',
  disabled,
  invalid,
  className,
  onCreate,
  createLabel = (q) => `Create “${q}”`,
  ...aria
}: ComboboxProps) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false);
  const [style, setStyle] = useState<CSSProperties>();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const needle = query.trim().toLowerCase();
  const shown = needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;
  const selected = options.find((o) => o.value === value);
  const canCreate = !!onCreate && !!query.trim() && shown.length === 0;

  const close = useCallback((refocus = false) => {
    setOpen(false);
    setQuery('');
    if (refocus) buttonRef.current?.focus();
  }, []);
  const closeQuietly = useCallback(() => close(), [close]);
  useCloseOnViewportChange(open, closeQuietly, popupRef);

  const openList = () => {
    if (buttonRef.current) setStyle(anchorBelow(buttonRef.current, POPUP_HEIGHT));
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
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

  const pick = (i: number) => {
    const o = shown[i];
    if (!o || o.disabled) return;
    onValueChange(o.value);
    close(true);
  };

  const create = async () => {
    if (!onCreate || !canCreate || creating) return;
    setCreating(true);
    try {
      const created = await onCreate(query.trim());
      if (created !== null) {
        onValueChange(created);
        close(true);
      }
    } finally {
      setCreating(false);
    }
  };

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (shown.length)
        setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (shown.length) pick(active);
      else void create();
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
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) openList();
          }
        }}
        className={cn(inputClass, 'cursor-pointer items-center justify-between gap-2 text-left')}
        {...aria}
      >
        <span className={cn('truncate', !selected && 'text-muted-foreground')}>
          {selected?.label ?? placeholder}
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
          isSelected={(v) => v === value}
          active={active}
          onActive={setActive}
          onPick={pick}
          searchPlaceholder={searchPlaceholder}
          emptyText={emptyText}
          createLabel={canCreate ? createLabel(query.trim()) : undefined}
          creating={creating}
          onCreate={() => void create()}
        />
      )}
    </div>
  );
}
