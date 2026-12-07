import { cn } from 'cn';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { LinkPending } from '@/components/shared/link-pending';

interface TableProps extends ComponentProps<'table'> {
  caption?: ReactNode;
  /** Classes for the scroll wrapper, e.g. a different `max-h-*`. */
  wrapperClassName?: string;
  /** Take the remaining height of a flex column (see `FillPage`) instead of the fixed `max-h` cap. */
  fill?: boolean;
}

/**
 * A semantic table that scrolls inside its own wrapper (both ways), never the page. The header row stays pinned
 * while the rows scroll; the wrapper is a focusable region so the keyboard can scroll it.
 */
export function Table({ className, caption, wrapperClassName, fill, children, ...props }: TableProps) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={typeof caption === 'string' ? caption : undefined}
      className={cn(
        'relative w-full max-w-full overflow-auto overscroll-contain focus-visible:outline-offset-[-2px]',
        fill ? 'min-h-0 flex-1' : 'max-h-[max(16rem,calc(100dvh-24rem))]',
        wrapperClassName,
      )}
    >
      <table className={cn('w-full caption-bottom border-collapse text-sm', className)} {...props}>
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export const THead = ({ className, ...p }: ComponentProps<'thead'>) => (
  <thead
    className={cn(
      '[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-muted [&_th]:shadow-[0_1px_0_0_var(--border)]',
      className,
    )}
    {...p}
  />
);
export const TBody = ({ className, ...p }: ComponentProps<'tbody'>) => (
  <tbody className={cn('[&_tr:last-child]:border-0', className)} {...p} />
);
export const Tr = ({ className, ...p }: ComponentProps<'tr'>) => (
  <tr className={cn('border-b transition-colors hover:bg-muted/40', className)} {...p} />
);
export const Th = ({ className, ...p }: ComponentProps<'th'>) => (
  <th
    scope="col"
    className={cn(
      'h-10 px-3 text-left align-middle text-xs font-medium tracking-wide whitespace-nowrap text-muted-foreground uppercase',
      className,
    )}
    {...p}
  />
);
export const Td = ({ className, ...p }: ComponentProps<'td'>) => (
  <td className={cn('px-3 py-2.5 align-middle', className)} {...p} />
);

interface SortHeaderProps {
  label: string;
  field: string;
  sort?: string;
  order?: 'asc' | 'desc';
  href: (field: string, order: 'asc' | 'desc') => string;
  className?: string;
}

/** A sortable column header: a link, so sorting works without client JavaScript. */
export function SortHeader({ label, field, sort, order, href, className }: SortHeaderProps) {
  const active = sort === field;
  const next = active && order === 'asc' ? 'desc' : 'asc';
  const Icon = !active ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown;
  return (
    <Th className={className} aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <Link
        href={href(field, next) as Route}
        className="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        {label}
        <Icon aria-hidden className="size-3" />
        <LinkPending />
      </Link>
    </Th>
  );
}
