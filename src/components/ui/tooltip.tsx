'use client';

import { cn } from 'cn';
import { useCallback, useId, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { useCloseOnViewportChange } from '@/hooks/use-anchored-position';

interface TooltipProps {
  content: ReactNode;
  side?: 'top' | 'bottom';
  /** `end` right-aligns the bubble to the control, for controls at the right edge of the screen. */
  align?: 'center' | 'end';
  children: ReactElement;
  className?: string;
}

const GAP = 8;
const HALF_WIDTH = 128; // half of max-w-64: keeps a centered bubble inside the viewport

/**
 * A tooltip shown on hover and on keyboard focus of the wrapped control; its text is the control's description
 * (aria-describedby). The bubble is `position: fixed`, so a scrolling ancestor (a table) never clips it and it
 * never adds a scrollbar. Esc, scrolling and resizing hide it. Do not put it inside an element with a CSS
 * transform (`translate`, `scale`, …): that element becomes the containing block of `fixed` and shifts the bubble.
 */
export function Tooltip({ content, side = 'top', align = 'center', children, className }: TooltipProps) {
  const id = useId();
  const [style, setStyle] = useState<CSSProperties>();
  const hide = useCallback(() => setStyle(undefined), []);
  useCloseOnViewportChange(!!style, hide);

  const show = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const x = Math.min(
      Math.max(r.left + r.width / 2, HALF_WIDTH + GAP),
      window.innerWidth - HALF_WIDTH - GAP,
    );
    setStyle({
      position: 'fixed',
      ...(side === 'top' ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }),
      ...(align === 'end' ? { right: window.innerWidth - r.right } : { left: x, translate: '-50% 0' }),
    });
  };

  return (
    <span
      className="inline-flex"
      aria-describedby={id}
      onPointerEnter={(e) => show(e.currentTarget)}
      onPointerLeave={hide}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      {children}
      <span
        role="tooltip"
        id={id}
        style={style}
        className={cn(
          'pointer-events-none fixed z-50 w-max max-w-64 rounded-md bg-foreground px-2 py-1 text-xs text-background shadow-md',
          style ? 'block motion-safe:animate-fade-in' : 'hidden',
          className,
        )}
      >
        {content}
      </span>
    </span>
  );
}
