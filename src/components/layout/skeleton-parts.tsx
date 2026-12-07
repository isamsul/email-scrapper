import { cn } from 'cn';
import type { CSSProperties, ReactNode } from 'react';
import { Card, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { FILL_CARD, FillPage } from './fill-page';

/** The shape of one table column: its grid track and the width of the placeholder bar in its cells. */
export interface SkeletonColumn {
  track: string;
  bar: string;
  /** Right-aligned (action columns). */
  end?: boolean;
}

/**
 * The frame of every page skeleton: as tall as the page itself (so showing it never makes the page scroll)
 * and clipped, with one polite "Loading" announcement for screen readers.
 */
export function SkeletonPage({ children }: { children: ReactNode }) {
  return (
    <FillPage className="overflow-hidden">
      <span role="status" className="sr-only">
        Loading
      </span>
      {children}
    </FillPage>
  );
}

/** The page title and description, and `actions` buttons of the given widths (Tailwind classes). */
export function HeaderSkeleton({ actions = [], below }: { actions?: string[]; below?: boolean }) {
  const buttons = actions.map((w, i) => <Skeleton key={i} className={cn('h-9', w)} />);
  return (
    <div
      className={cn('mb-4 shrink-0', below ? 'grid gap-3' : 'flex flex-wrap items-end justify-between gap-4')}
    >
      <div className="grid gap-2">
        <Skeleton className="h-7 w-48 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {buttons.length > 0 && <div className="flex flex-wrap gap-2">{buttons}</div>}
    </div>
  );
}

/** A row of stat cards, the same shape as `StatCard`. */
export function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid shrink-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-xl border bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="size-4" />
          </div>
          <Skeleton className="mt-3 h-7 w-24" />
          <Skeleton className="mt-2 h-3 w-32 max-w-full" />
        </div>
      ))}
    </div>
  );
}

/** The search box, then one placeholder per filter control (their widths as Tailwind classes). */
export function FilterBarSkeleton({ filters = [] }: { filters?: string[] }) {
  return (
    <div className="flex shrink-0 flex-wrap items-end gap-2 border-b px-5 py-3">
      <Skeleton className="h-9 min-w-48 flex-1" />
      {filters.map((w, i) => (
        <Skeleton key={i} className={cn('h-9', w)} />
      ))}
    </div>
  );
}

/** A row of pill links, such as the job status filter. */
export function PillsSkeleton({ count }: { count: number }) {
  return (
    <div className="flex shrink-0 flex-wrap gap-2 border-b px-5 py-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-7 w-20 rounded-full" />
      ))}
    </div>
  );
}

/** The tab links above a table, such as Emails / Websites. */
export function TabsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="flex shrink-0 gap-6 px-5 pt-4">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-5 w-24" />
      ))}
    </div>
  );
}

/**
 * A table: a header row and `rows` rows laid out on one grid, with an optional leading checkbox or avatar. It
 * takes the remaining height of its card and clips what does not fit.
 */
export function TableSkeleton({
  columns,
  rows = 14,
  lead,
}: {
  columns: SkeletonColumn[];
  rows?: number;
  lead?: 'checkbox' | 'avatar';
}) {
  const style: CSSProperties = {
    gridTemplateColumns: `${lead ? '2.5rem ' : ''}${columns.map((c) => c.track).join(' ')}`,
  };
  const cells = (header: boolean, row: number) =>
    columns.map((c, i) => (
      <div key={i} className={cn('flex px-3', c.end && 'justify-end')}>
        <Skeleton
          className={cn(
            header ? 'h-3 bg-muted-foreground/20' : 'h-4',
            // Vary the bar widths a little so the rows do not look stamped.
            header || (row + i) % 3 ? c.bar : 'w-1/2',
          )}
        />
      </div>
    ));
  return (
    <div className="min-h-0 flex-1 overflow-hidden" aria-hidden>
      <div className="grid h-10 items-center border-b bg-muted/50" style={style}>
        {lead && <span />}
        {cells(true, 0)}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid h-12 items-center border-b" style={style}>
          {lead === 'checkbox' && <Skeleton className="mx-auto size-4" />}
          {lead === 'avatar' && <Skeleton className="mx-3 size-8 rounded-full" />}
          {cells(false, r)}
        </div>
      ))}
    </div>
  );
}

/** The pagination bar pinned under a table. */
export function PaginationSkeleton() {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
      <Skeleton className="h-8 w-56 max-w-full" />
      <Skeleton className="h-8 w-44" />
    </div>
  );
}

/** A card filling the page, in which the given parts stack (filters, then a table, then pagination). */
export function FillCardSkeleton({ children, className }: { children: ReactNode; className?: string }) {
  return <Card className={cn(FILL_CARD, className)}>{children}</Card>;
}

/** A card with a heading and a description, like a form section. */
export function SectionCardSkeleton({ children, footer }: { children: ReactNode; footer?: boolean }) {
  return (
    <Card>
      <CardHeader>
        <div className="grid gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </CardHeader>
      <div className="px-5 py-4">{children}</div>
      {footer && (
        <div className="flex items-center justify-between gap-2 border-t px-5 py-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-9 w-28" />
        </div>
      )}
    </Card>
  );
}

/** A labelled field: a short label over a control. */
export function FieldSkeleton({ control = 'h-9' }: { control?: string }) {
  return (
    <div className="grid gap-2">
      <Skeleton className="h-4 w-28" />
      <Skeleton className={cn('w-full', control)} />
    </div>
  );
}
