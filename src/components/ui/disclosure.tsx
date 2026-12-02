'use client';

import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';

interface DisclosureProps extends Omit<ComponentProps<'details'>, 'children'> {
  /** The always visible toggle content. */
  summary: ReactNode;
  summaryClassName?: string;
  summaryLabel?: string;
  children: ReactNode;
}

/**
 * A menu on a native <details>: it works without JavaScript, and with it also closes on a click or tap
 * outside, on Esc (focus returns to the toggle) and after a link or button inside it is used.
 */
export function Disclosure({ summary, summaryClassName, summaryLabel, children, ...props }: DisclosureProps) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onPointerDown = (e: PointerEvent) => {
      if (el.open && !el.contains(e.target as Node)) el.open = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !el.open) return;
      el.open = false;
      el.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <details
      ref={ref}
      {...props}
      onClick={(e) => {
        props.onClick?.(e);
        const target = e.target as Element;
        if (target.closest('summary')) return;
        if (target.closest('a[href], button')) ref.current!.open = false;
      }}
    >
      <summary aria-label={summaryLabel} className={summaryClassName}>
        {summary}
      </summary>
      {children}
    </details>
  );
}
