'use client';

import { cn } from 'cn';
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useCloseOnViewportChange } from '@/hooks/use-anchored-position';

const GAP = 6;
const MAX_WIDTH = 384; // max-w-sm

interface TruncateTipProps {
  children: ReactNode;
  className?: string;
}

/**
 * One tooltip for a whole table: hovering (or focusing a link in) a cell whose text is cut off by `truncate` shows
 * the full text in a bubble; cells that fit show nothing. A single listener on the wrapper instead of a tooltip
 * per cell keeps a table of hundreds of cells light. The text stays in the DOM, so screen readers read all of it;
 * the bubble is `position: fixed`, so the table's scroll region never clips it.
 */
export function TruncateTip({ children, className }: TruncateTipProps) {
  const [tip, setTip] = useState<{ text: string; style: CSSProperties }>();
  const current = useRef<Element | null>(null);
  const hide = useCallback(() => {
    current.current = null;
    setTip(undefined);
  }, []);
  useCloseOnViewportChange(!!tip, hide);

  const show = (target: EventTarget) => {
    const cell = (target as Element).closest('td');
    if (cell === current.current) return;
    if (!cell || cell.scrollWidth <= cell.clientWidth) return hide();
    current.current = cell;
    const r = cell.getBoundingClientRect();
    const below = r.bottom + 48 < window.innerHeight;
    setTip({
      text: cell.textContent ?? '',
      style: {
        position: 'fixed',
        left: Math.max(GAP, Math.min(r.left, window.innerWidth - MAX_WIDTH - GAP)),
        ...(below ? { top: r.bottom + GAP } : { bottom: window.innerHeight - r.top + GAP }),
      },
    });
  };

  return (
    <div
      className={className}
      onPointerOver={(e) => show(e.target)}
      onPointerLeave={hide}
      onFocus={(e) => show(e.target)}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      {children}
      {tip && (
        <span
          role="tooltip"
          style={tip.style}
          className={cn(
            'pointer-events-none fixed z-50 w-max max-w-sm rounded-md bg-foreground px-2 py-1 text-xs break-all text-background shadow-md',
            'motion-safe:animate-fade-in',
          )}
        >
          {tip.text}
        </span>
      )}
    </div>
  );
}
