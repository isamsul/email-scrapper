'use client';

import { cn } from 'cn';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { inputClass } from './input';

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
 * typing a letter jumps to the next option starting with it. Use NativeSelect for long lists.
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
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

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
      if (!open) setOpen(true);
      else move(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open) pick(active);
      else setOpen(true);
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
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${baseId}-list`}
        aria-activedescendant={open ? `${baseId}-opt-${active}` : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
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
          id={`${baseId}-list`}
          role="listbox"
          tabIndex={-1}
          className="absolute z-40 mt-1 max-h-64 w-full overflow-auto rounded-md border bg-surface-raised p-1 shadow-md motion-safe:animate-scale-in"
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
