import { createHash } from 'node:crypto';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { logger } from '@/server/logger';
import type { Found } from '../engine/extract';
import {
  NOT_MODIFIED,
  type Fetch,
  type Loaded,
  type Mode,
  type PageRecord,
  type PagesView,
} from '../engine/pages';
import { packJson, unpackJson } from './codec';

/** 16 bytes of sha-256 over mode + pageKey: a fixed-size primary key instead of a long text index. */
export const keyOf = (mode: Mode, key: string): Buffer =>
  createHash('sha256').update(`${mode}\0${key}`).digest().subarray(0, 16);
const idOf = (mode: Mode, key: string) => `${mode}\0${key}`;
const MODE_CODE: Record<Mode, number> = { http: 0, browser: 1 };

interface Entry {
  at: number;
  gone: boolean;
  rec?: PageRecord;
}

interface RawPage {
  key: Uint8Array;
  fetched_at: Date;
  gone: boolean;
  url: string;
  title: string | null;
  etag: string | null;
  last_modified: string | null;
  emails: Found[] | null;
  links: Uint8Array | null;
}

interface PendingRow {
  mode: Mode;
  key: string;
  at: number;
  gone: boolean;
  rec?: PageRecord;
}

const LOAD_BATCH = 300;
const FLUSH_MS = 250;
const FLUSH_OPS = 500;
const ROWS_PER_STATEMENT = 200;
const MAX_SITEMAPS = 200; // origins; a job of thousands of sites must not keep every site's URLs until it ends

function entryOf(r: RawPage): Entry {
  const at = r.fetched_at.getTime();
  if (r.gone) return { at, gone: true };
  const rec: PageRecord = {
    url: r.url,
    emails: r.emails ?? [],
    links: unpackJson<string[]>(r.links) ?? [],
    at,
  };
  if (r.title !== null) rec.title = r.title;
  if (r.etag !== null) rec.etag = r.etag;
  if (r.last_modified !== null) rec.lastModified = r.last_modified;
  return { at, gone: false, rec };
}

/** Collects every key asked for in the same tick into one `WHERE key = ANY(...)` query. */
class PageLoader {
  private queue = new Map<
    string,
    { buf: Buffer; waiters: [(e: Entry | undefined) => void, (err: unknown) => void][] }
  >();
  private scheduled = false;

  get(mode: Mode, key: string): Promise<Entry | undefined> {
    return new Promise((resolve, reject) => {
      const buf = keyOf(mode, key);
      const hex = buf.toString('hex');
      const q = this.queue.get(hex);
      if (q) q.waiters.push([resolve, reject]);
      else this.queue.set(hex, { buf, waiters: [[resolve, reject]] });
      if (!this.scheduled) {
        this.scheduled = true;
        setImmediate(() => void this.run());
      }
    });
  }

  private async run(): Promise<void> {
    this.scheduled = false;
    const batch = [...this.queue.values()];
    this.queue = new Map();
    for (let i = 0; i < batch.length; i += LOAD_BATCH) {
      const part = batch.slice(i, i + LOAD_BATCH);
      try {
        const rows = await prisma.$queryRaw<
          RawPage[]
        >`SELECT key, fetched_at, gone, url, title, etag, last_modified, emails, links
          FROM pages WHERE key IN (${Prisma.join(part.map((q) => q.buf))})`;
        const byKey = new Map(rows.map((r) => [Buffer.from(r.key).toString('hex'), entryOf(r)]));
        for (const q of part) for (const [ok] of q.waiters) ok(byKey.get(q.buf.toString('hex')));
      } catch (err) {
        for (const q of part) for (const [, bad] of q.waiters) bad(err);
      }
    }
  }
}

/**
 * Buffers page writes and flushes them every 250 ms (or 500 pages) as multi-row upserts in one transaction.
 * Until flushed, rows are served from memory, so a crawl reads its own writes. The newest copy of a page wins.
 */
class PageWriter {
  private pending = new Map<string, PendingRow>();
  private inFlight = new Map<string, PendingRow>();
  private touches = new Map<string, { mode: Mode; key: string; at: number }>();
  private timer: NodeJS.Timeout | null = null;
  private chain: Promise<void> = Promise.resolve();

  peek(mode: Mode, key: string): PendingRow | undefined {
    const id = idOf(mode, key);
    return this.pending.get(id) ?? this.inFlight.get(id);
  }

  peekTouch(mode: Mode, key: string): number | undefined {
    return this.touches.get(idOf(mode, key))?.at;
  }

  add(row: PendingRow): void {
    const id = idOf(row.mode, row.key);
    this.pending.set(id, row);
    this.touches.delete(id);
    this.schedule();
  }

  touch(mode: Mode, key: string, at: number): void {
    const p = this.pending.get(idOf(mode, key));
    if (p) {
      p.at = at;
      if (p.rec) p.rec = { ...p.rec, at };
    } else this.touches.set(idOf(mode, key), { mode, key, at });
    this.schedule();
  }

  private schedule(): void {
    if (this.pending.size + this.touches.size >= FLUSH_OPS) void this.flush();
    else if (!this.timer) {
      this.timer = setTimeout(() => {
        this.timer = null;
        void this.flush();
      }, FLUSH_MS);
      this.timer.unref();
    }
  }

  flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.chain = this.chain.then(() => this.flushNow());
    return this.chain;
  }

  async drain(): Promise<void> {
    while (this.pending.size || this.touches.size || this.inFlight.size) await this.flush();
    await this.chain;
  }

  private async flushNow(): Promise<void> {
    if (!this.pending.size && !this.touches.size) return;
    this.inFlight = this.pending;
    this.pending = new Map();
    const touches = [...this.touches.values()];
    this.touches = new Map();
    try {
      for (let attempt = 1; ; attempt++) {
        try {
          await this.write([...this.inFlight.values()], touches);
          return;
        } catch (err) {
          if (attempt >= 2) {
            logger.error(
              { err, pages: this.inFlight.size },
              'could not store fetched pages; they will be fetched again',
            );
            return;
          }
          await new Promise((r) => setTimeout(r, 500));
        }
      }
    } finally {
      this.inFlight = new Map();
    }
  }

  private async write(rows: PendingRow[], touches: { mode: Mode; key: string; at: number }[]): Promise<void> {
    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < rows.length; i += ROWS_PER_STATEMENT) {
        const values = rows.slice(i, i + ROWS_PER_STATEMENT).map((r) => {
          const rec = r.rec;
          const emails = rec ? JSON.stringify(rec.emails ?? []) : null;
          return Prisma.sql`(${keyOf(r.mode, r.key)}, ${MODE_CODE[r.mode]}::smallint, ${rec?.url ?? r.key}, ${rec?.title ?? null},
            ${rec?.etag ?? null}, ${rec?.lastModified ?? null}, ${emails}::jsonb, ${rec?.links.length ? packJson(rec.links) : null},
            ${r.gone}, ${new Date(r.at)})`;
        });
        await tx.$executeRaw`INSERT INTO pages (key, mode, url, title, etag, last_modified, emails, links, gone, fetched_at)
          VALUES ${Prisma.join(values)}
          ON CONFLICT (key) DO UPDATE SET url = excluded.url, title = excluded.title, etag = excluded.etag,
            last_modified = excluded.last_modified, emails = excluded.emails, links = excluded.links, gone = excluded.gone,
            fetched_at = excluded.fetched_at
          WHERE excluded.fetched_at >= pages.fetched_at`;
      }
      for (const t of touches) {
        await tx.$executeRaw`UPDATE pages SET fetched_at = ${new Date(t.at)} WHERE key = ${keyOf(t.mode, t.key)} AND fetched_at < ${new Date(t.at)}`;
      }
    });
  }
}

/**
 * The page cache in PostgreSQL, behind the engine's PagesView: reuse a fresh copy, wait for a fetch another
 * site has under way, or fetch (conditionally when the copy is stale). One instance per worker process.
 */
export class PageStore {
  private readonly loader = new PageLoader();
  private readonly writer = new PageWriter();
  private readonly touched = new WeakSet<PageRecord>();
  private readonly inflight = new Map<string, Promise<PageRecord | null>>();
  private readonly sitemaps = new Map<string, Promise<string[]>>();
  pages = 0;

  async init(): Promise<this> {
    const [r] = await prisma.$queryRaw<
      { n: number }[]
    >`SELECT reltuples::bigint::int AS n FROM pg_class WHERE relname = 'pages'`;
    this.pages = Math.max(0, r?.n ?? 0);
    return this;
  }

  private async entry(mode: Mode, key: string): Promise<Entry | undefined> {
    const p = this.writer.peek(mode, key);
    if (p) return { at: p.at, gone: p.gone, rec: p.rec };
    const e = await this.loader.get(mode, key);
    const t = this.writer.peekTouch(mode, key);
    if (e && t !== undefined && t > e.at) return { ...e, at: t, rec: e.rec && { ...e.rec, at: t } };
    return e;
  }

  view(): PagesView {
    const count = () => this.pages;
    const view: PagesView = {
      get pages() {
        return count();
      },
      withSite: () => view,
      get: async (mode, key) => (await this.entry(mode, key))?.rec,
      put: async (mode, key, rec, cutoff = Infinity) => {
        const e = await this.entry(mode, key);
        if (!e || e.at < cutoff) this.writer.add({ mode, key, at: rec.at, gone: false, rec });
      },
      markGone: (mode, key, at = Date.now()) => this.writer.add({ mode, key, at, gone: true }),
      load: (mode, key, cutoff, fetch) => this.load(mode, key, cutoff, fetch),
      sitemap: (origin, load, complete) => this.sitemap(origin, load, complete),
    };
    return view;
  }

  private async load(mode: Mode, key: string, cutoff: number, fetch: Fetch): Promise<Loaded> {
    const id = idOf(mode, key);
    let stale: Entry | undefined;
    for (;;) {
      const e = await this.entry(mode, key);
      if (e && e.at >= cutoff) {
        if (e.gone) return 'gone';
        if (e.rec) return { rec: e.rec, reused: true };
      }
      const flying = this.inflight.get(id);
      if (!flying) {
        stale = e;
        break;
      }
      const rec = await flying;
      if (rec) return { rec, reused: true };
    }
    const old = stale && !stale.gone ? stale.rec : undefined;
    const p = fetch(old).then((r) =>
      r === NOT_MODIFIED ? (old ? this.revalidated(mode, key, old) : null) : r,
    );
    this.inflight.set(
      id,
      p.catch(() => null),
    );
    try {
      const rec = await p;
      if (!rec) {
        const e = await this.entry(mode, key);
        return e?.gone && e.at >= cutoff ? 'gone' : null;
      }
      if (!this.touched.delete(rec)) this.writer.add({ mode, key, at: rec.at, gone: false, rec });
      return { rec, reused: false };
    } finally {
      this.inflight.delete(id);
    }
  }

  private revalidated(mode: Mode, key: string, old: PageRecord): PageRecord {
    const rec = { ...old, at: Date.now() };
    this.writer.touch(mode, key, rec.at);
    this.touched.add(rec);
    return rec;
  }

  private sitemap(origin: string, load: () => Promise<string[]>, complete: () => boolean): Promise<string[]> {
    let p = this.sitemaps.get(origin);
    if (p) {
      this.sitemaps.delete(origin); // set again below: the map's order is "last used"
      this.sitemaps.set(origin, p);
    } else {
      p = load();
      this.sitemaps.set(origin, p);
      if (this.sitemaps.size > MAX_SITEMAPS) this.sitemaps.delete(this.sitemaps.keys().next().value!);
      p.then(
        () => {
          if (!complete()) this.sitemaps.delete(origin);
        },
        () => this.sitemaps.delete(origin),
      );
    }
    return p;
  }

  /** Sitemaps are kept for one job only (and within it, those of the last MAX_SITEMAPS origins used). */
  forgetSitemaps(): void {
    this.sitemaps.clear();
  }

  flush(): Promise<void> {
    return this.writer.drain();
  }
}
