'use client';

import { cn } from 'cn';
import { useNavigationPending } from '@/providers/navigation-progress-provider';

/**
 * The loading line on the top bar's bottom edge: a primary-colored sweep from left to right while a table
 * navigation (search, filter, sort, page, page size, tab) is pending. It fades in after a short delay, so
 * instant navigations don't flash it. With reduced motion it is a still line instead of a sweep.
 */
export function TopProgressBar() {
  const pending = useNavigationPending();
  return (
    <div
      role={pending ? 'progressbar' : undefined}
      aria-label={pending ? 'Loading results' : undefined}
      aria-hidden={pending ? undefined : true}
      className={cn(
        'pointer-events-none absolute inset-x-0 -bottom-px h-0.5 overflow-hidden bg-primary/15 transition-opacity duration-200 ease-out',
        pending ? 'opacity-100 delay-150' : 'opacity-0 delay-0',
      )}
    >
      {pending && (
        <div className="h-full w-full bg-primary/60 motion-safe:w-2/5 motion-safe:animate-progress motion-safe:bg-linear-to-r motion-safe:from-transparent motion-safe:via-primary motion-safe:to-transparent" />
      )}
    </div>
  );
}
