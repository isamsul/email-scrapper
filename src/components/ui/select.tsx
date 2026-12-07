'use client';

import { cn } from 'cn';
import { Check, ChevronDown } from 'lucide-react';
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
import { inputClass } from './input';

const LIST_MAX_HEIGHT = 256; // max-h-64

export interface SelectOption<V extends string> {
  value: V;
  label: string;
  disabled?: boolean;
}

interface SelectProps<V extends string> {
  id?: string;
  value: V | undefined;
  onValueChange: (value: V) => void;
  options: SelectOption<V>[];
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  'aria-describedby'?: string;
  'aria-label'?: string;
}

/**
 * A custom single-select (WAI-ARIA combobox + listbox pattern): arrow keys move, Enter/Space pick, Esc closes,
 * typing a letter jumps to the next option starting with it. In a plain <form> use FormSelect (it adds the
 * hidden input); the platform's own NativeSelect is still there, but its popup closed at once for some users.
 */
export function Select<V extends string>({
  id,
  value,
  onValueChange,
  options,
  placeholder = 'Select…',
  disabled,
  invalid,
  className,
  ...aria
}: SelectProps<V>) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value),
    ),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [listStyle, setListStyle] = useState<CSSProperties>();
  const selected = options.find((o) => o.value === value);

  const close = useCallback(() => setOpen(false), []);
  // The list is position: fixed (measured on open), so a scrolling ancestor such as a table never clips it.
  const openList = () => {
    if (buttonRef.current) setListStyle(anchorBelow(buttonRef.current, LIST_MAX_HEIGHT));
    setOpen(true);
  };
  useCloseOnViewportChange(open, close, listRef);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${baseId}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, baseId]);

  const move = (dir: 1 | -1) => {
    for (let i = 1; i <= options.length; i++) {
      const n = (active + dir * i + options.length) % options.length;
      if (!options[n]?.disabled) return setActive(n);
    }
  };
  const pick = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    onValueChange(o.value);
    setOpen(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) openList();
      else move(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open) pick(active);
      else openList();
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive(e.key === 'Home' ? 0 : options.length - 1);
    } else if (/^\w$/.test(e.key)) {
      const n = options.findIndex(
        (o, i) => i > active && o.label.toLowerCase().startsWith(e.key.toLowerCase()),
      );
      const m = n >= 0 ? n : options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (m >= 0) setActive(m);
    }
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
        aria-activedescendant={open ? `${baseId}-opt-${active}` : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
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
        <ul
          ref={listRef}
          id={`${baseId}-list`}
          role="listbox"
          tabIndex={-1}
          style={listStyle}
          className="z-40 max-h-64 overflow-auto rounded-md border bg-surface-raised p-1 shadow-md motion-safe:animate-scale-in"
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${baseId}-opt-${i}`}
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled || undefined}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm',
                i === active && 'bg-muted',
                o.disabled && 'cursor-not-allowed opacity-50',
              )}
            >
              {o.label}
              {o.value === value && <Check aria-hidden className="size-4 text-primary" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
