import { Skeleton } from '@/components/ui/skeleton';

/**
 * The loading state of a dashboard page. It is exactly as tall as the space under the top bar (and clips
 * anything beyond), so showing it never makes the page scroll; the last block takes the remaining height.
 */
export function PageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex h-[calc(100dvh-7rem)] min-h-64 flex-col gap-6 overflow-hidden sm:h-[calc(100dvh-7.5rem)]"
    >
      <div className="grid shrink-0 gap-2">
        <Skeleton className="h-7 w-56 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 sm:h-24" />
        ))}
      </div>
      <Skeleton className="min-h-0 flex-1" />
    </div>
  );
}
