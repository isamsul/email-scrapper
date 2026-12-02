'use client';

import { useEffect, type CSSProperties, type RefObject } from 'react';

/**
 * Where a popup sits when it is `position: fixed` next to an element. Fixed popups are not clipped by a
 * scrolling ancestor (a table wrapper, a dialog body), so they never add an inner scrollbar there.
 */
export function anchorBelow(anchor: HTMLElement, height: number, gap = 4): CSSProperties {
  const r = anchor.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  const flip = below < height + gap && r.top > below;
  return {
    position: 'fixed',
    left: r.left,
    width: r.width,
    ...(flip ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
  };
}

/** Calls `onClose` when the page or an ancestor scrolls or the window resizes (a fixed popup would drift). */
export function useCloseOnViewportChange(
  active: boolean,
  onClose: () => void,
  ignore?: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!active) return;
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && ignore?.current?.contains(e.target)) return;
      onClose();
    };
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onClose);
    };
  }, [active, onClose, ignore]);
}
