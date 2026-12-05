import { hrefWith } from './search-params';

/** The rows-per-page choices every paginated table offers. */
export const PAGE_SIZES = [10, 20, 50, 100] as const;

export interface PageSizeProps {
  /** Which table: its choice is remembered in the cookie `ps_<table>`. */
  table: string;
  value: number;
  /** The page's own URL for each size (the page number starts over). */
  hrefs: Record<number, string>;
}

interface CookieReader {
  get(name: string): { value: string } | undefined;
}

export const pageSizeCookie = (table: string) => `ps_${table}`;

const allowed = (n: number): n is (typeof PAGE_SIZES)[number] =>
  (PAGE_SIZES as readonly number[]).includes(n);

/** Rows per page: the URL's `limit`, else the remembered choice for this table, else `fallback`. */
export function pageSize(
  table: string,
  params: Record<string, string>,
  cookies: CookieReader,
  fallback: number,
): number {
  for (const raw of [params.limit, cookies.get(pageSizeCookie(table))?.value]) {
    const n = Number(raw);
    if (allowed(n)) return n;
  }
  return fallback;
}

/** What `<Pagination pageSize>` needs: the current size and a link for each size. */
export function pageSizeProps(
  table: string,
  path: string,
  params: Record<string, string>,
  value: number,
): PageSizeProps {
  return {
    table,
    value,
    hrefs: Object.fromEntries(
      PAGE_SIZES.map((n) => [n, hrefWith(path, params, { limit: n, page: undefined })]),
    ),
  };
}
