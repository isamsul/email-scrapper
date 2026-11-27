import { cn } from 'cn';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

/** A semantic, horizontally scrollable table. Rows and cells are plain elements, styled. */
export function Table({ className, caption, ...props }: ComponentProps<'table'> & { caption?: ReactNode }) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table className={cn('w-full caption-bottom border-collapse text-sm', className)} {...props}>
        {caption && <caption className="sr-only">{caption}</caption>}
        {props.children}
      </table>
    </div>
  );
}

export const THead = ({ className, ...p }: ComponentProps<'thead'>) => (
  <thead className={cn('bg-muted/60 [&_tr]:border-b', className)} {...p} />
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
      </Link>
    </Th>
  );
}
