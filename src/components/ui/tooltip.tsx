'use client';

import { cn } from 'cn';
import {
  useCallback,
  useId,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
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
 * The behaviour of a tooltip, for a control that can't be wrapped (a <summary>): spread `anchor` on the control and
 * render `bubble` anywhere inside it or beside it. It shows on hover and keyboard focus; Esc, scrolling and
 * resizing hide it.
 */
export function useTooltip({
  content,
  side = 'top',
  align = 'center',
  className,
}: Omit<TooltipProps, 'children'>) {
  const id = useId();
  const [style, setStyle] = useState<CSSProperties>();
  const hide = useCallback(() => setStyle(undefined), []);
  useCloseOnViewportChange(!!style, hide);

  const show = (el: Element) => {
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

  const anchor = {
    'aria-describedby': id,
    onPointerEnter: (e: PointerEvent) => show(e.currentTarget),
    onPointerLeave: hide,
    onFocus: (e: FocusEvent) => show(e.currentTarget),
    onBlur: hide,
    onClick: hide, // what it opened or changed is now on screen
    onKeyDown: (e: KeyboardEvent) => e.key === 'Escape' && hide(),
  };
  const bubble = (
    <span
      role="tooltip"
      id={id}
      style={style}
      className={cn(
        'pointer-events-none fixed z-50 w-max max-w-64 rounded-md bg-foreground px-2 py-1 text-xs font-normal text-background shadow-md',
        style ? 'block motion-safe:animate-fade-in' : 'hidden',
        className,
      )}
    >
      {content}
    </span>
  );
  return { anchor, bubble };
}

/**
 * A tooltip shown on hover and on keyboard focus of the wrapped control; its text is the control's description
 * (aria-describedby). The bubble is `position: fixed`, so a scrolling ancestor (a table) never clips it and it
 * never adds a scrollbar. Do not put it inside an element with a CSS transform (`translate`, `scale`, …): that
 * element becomes the containing block of `fixed` and shifts the bubble.
 */
export function Tooltip({ children, ...props }: TooltipProps) {
  const { anchor, bubble } = useTooltip(props);
  return (
    <span className="inline-flex" {...anchor}>
      {children}
      {bubble}
    </span>
  );
}
