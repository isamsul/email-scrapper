import { cn } from 'cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { LinkPending } from '@/components/shared/link-pending';
import type { PageSizeProps } from '@/lib/page-size';
import { PageSizeSelect } from './page-size-select';

interface PaginationProps {
  page: number;
  totalPage: number;
  total: number;
  limit: number;
  href: (page: number) => string;
  /** Adds the "Rows per page" picker after the range. */
  pageSize?: PageSizeProps;
  /** Set to false to keep the page's scroll position when a link is followed. */
  scroll?: boolean;
  className?: string;
}

/** Page numbers around the current one, with gaps: 1 … 4 5 [6] 7 8 … 20. */
function pagesAround(page: number, last: number): (number | 'gap')[] {
  const set = new Set(
    [1, last, page - 2, page - 1, page, page + 1, page + 2].filter((p) => p >= 1 && p <= last),
  );
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1]! > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

const item =
  'inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring';

/** Server-rendered pagination: plain links (no client JS), the current page marked for screen readers. */
export function Pagination({
  page,
  totalPage,
  total,
  limit,
  href,
  pageSize,
  scroll,
  className,
}: PaginationProps) {
  const from = total ? Math.min((page - 1) * limit + 1, total) : 0;
  const to = Math.min(page * limit, total);
  return (
    <nav
      aria-label="Pagination"
      className={cn('flex flex-wrap items-center justify-between gap-3 text-sm', className)}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p className="text-muted-foreground tabular">
          {from}–{to} of {total.toLocaleString()}
        </p>
        {pageSize && <PageSizeSelect {...pageSize} />}
      </div>
      {totalPage > 1 && (
        <ul className="flex items-center gap-1">
          <li>
            {page > 1 ? (
              <Link
                scroll={scroll}
                href={href(page - 1) as Route}
                className={cn(item, 'hover:bg-muted')}
                aria-label="Previous page"
                rel="prev"
              >
                <ChevronLeft className="size-4" aria-hidden />
                <LinkPending />
              </Link>
            ) : (
              <span className={cn(item, 'opacity-40')} aria-hidden>
                <ChevronLeft className="size-4" />
              </span>
            )}
          </li>
          {pagesAround(page, totalPage).map((p, i) =>
            p === 'gap' ? (
              <li key={`gap-${i}`} aria-hidden className="px-1 text-muted-foreground">
                …
              </li>
            ) : (
              <li key={p}>
                <Link
                  scroll={scroll}
                  href={href(p) as Route}
                  aria-current={p === page ? 'page' : undefined}
                  className={cn(
                    item,
                    'tabular',
                    p === page ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
                  )}
                >
                  {p}
                  <LinkPending />
                </Link>
              </li>
            ),
          )}
          <li>
            {page < totalPage ? (
              <Link
                scroll={scroll}
                href={href(page + 1) as Route}
                className={cn(item, 'hover:bg-muted')}
                aria-label="Next page"
                rel="next"
              >
                <ChevronRight className="size-4" aria-hidden />
                <LinkPending />
              </Link>
            ) : (
              <span className={cn(item, 'opacity-40')} aria-hidden>
                <ChevronRight className="size-4" />
              </span>
            )}
          </li>
        </ul>
      )}
    </nav>
  );
}
