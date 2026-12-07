'use client';

import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { usePendingSignal } from '@/providers/navigation-progress-provider';
import { PAGE_SIZES, pageSizeCookie, type PageSizeProps } from '@/lib/page-size';
import { Select } from './select';

const OPTIONS = PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }));
const ONE_YEAR = 60 * 60 * 24 * 365;

/** "Rows per page": remembers the choice per table in a cookie, then opens the same page with that size. */
export function PageSizeSelect({ table, value, hrefs }: PageSizeProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  usePendingSignal(pending);
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground" aria-hidden>
        Rows per page
      </span>
      <Select
        aria-label="Rows per page"
        value={String(value)}
        options={OPTIONS}
        className="w-[4.5rem] [&_button]:h-8"
        onValueChange={(v) => {
          document.cookie = `${pageSizeCookie(table)}=${v}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
          start(() => router.replace(hrefs[Number(v)] as Route, { scroll: false }));
        }}
      />
    </div>
  );
}
