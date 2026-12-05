import { cn } from 'cn';
import type { ReactNode } from 'react';

/**
 * A dashboard page that is exactly as tall as the space under the top bar and its padding, so a table card
 * inside it (`flex-1`, with the table's `fill` prop) takes the remaining height and scrolls on its own, with
 * the pagination pinned at the bottom. Below its minimum height the page scrolls as usual.
 */
export function FillPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex h-[calc(100dvh-5rem)] min-h-[28rem] flex-col sm:h-[calc(100dvh-5.5rem)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Classes for the `Card` that holds the table in a `FillPage`. */
export const FILL_CARD = 'flex min-h-0 flex-1 flex-col';
