import type { Found } from './extract';

/**
 * What one fetched page yielded, independent of the site that fetched it: any site of any list that reaches the
 * page again takes this instead of requesting it (a page is scraped once, ever, until it goes stale).
 */
export interface PageRecord {
  url: string; // the page's final URL after redirects
  emails: Found[];
  title?: string; // the page's <h1> or <title> as a department name, when it has a usable one
  links: string[]; // crawlable same-site links, each page once; same-origin ones as path + query, resolved against `url`
  at: number; // when the page was fetched or last revalidated (epoch ms)
  etag?: string; // validators the server gave, to revalidate the page with a conditional request
  lastModified?: string;
}

/** `http`: fetched with plain HTTP; `browser`: rendered by Chromium (the two never stand in for each other). */
export type Mode = 'http' | 'browser';

/** What the cached copy answered a conditional request with: "unchanged" (a 304). */
export const NOT_MODIFIED = Symbol('not modified');

/** Gets a page from the network. `stale` is the stored older copy to revalidate. */
export type Fetch = (stale?: PageRecord) => Promise<PageRecord | typeof NOT_MODIFIED | null>;
export type Loaded = { rec: PageRecord; reused: boolean } | 'gone' | null;

/** The page store as one crawl sees it. Implemented by `PgPagesView` (src/modules/scraper/store). */
export interface PagesView {
  readonly pages: number;
  /** The same store, for this input website. */
  withSite(site: string): PagesView;
  get(mode: Mode, key: string): Promise<PageRecord | undefined>;
  put(mode: Mode, key: string, rec: PageRecord, cutoff?: number): Promise<void>;
  markGone(mode: Mode, key: string, at?: number): void;
  load(mode: Mode, key: string, cutoff: number, fetch: Fetch): Promise<Loaded>;
  sitemap(origin: string, load: () => Promise<string[]>, complete: () => boolean): Promise<string[]>;
}
