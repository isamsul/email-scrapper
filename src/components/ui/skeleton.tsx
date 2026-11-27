import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** A loading placeholder. Hidden from screen readers; the surrounding region announces the loading state. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className={cn('rounded-md bg-muted motion-safe:animate-shimmer', className)}
      {...props}
    />
  );
}
