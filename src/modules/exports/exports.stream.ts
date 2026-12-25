import 'server-only';
import { stringify } from 'csv-stringify/sync';
import { Zip, ZipDeflate } from 'fflate';
import { safeCell } from '@/modules/scraper/engine/cells';
import { logger } from '@/server/logger';
import type { ExportColumn } from './exports.columns';
import { exportsRepository } from './exports.repository';
import type { ExportQuery } from './exports.schema';

const BATCH = 2_000;

export interface ExportList {
  id: number;
  name: string;
  category: { id: number; name: string };
}

type Row = { name: string; email: string; website: string; link: string };
type Chunks = AsyncGenerator<Uint8Array, void>;

const CELL: Record<ExportColumn, (r: Row, l: ExportList) => string> = {
  name: (r) => r.name,
  email: (r) => r.email,
  website: (r) => r.website,
  link: (r) => r.link,
  list: (_r, l) => l.name,
  category: (_r, l) => l.category.name,
};

const enc = new TextEncoder();
const header = (q: ExportQuery) => enc.encode(stringify([q.columns]));

/** What an export has written so far: shared by all files of a ZIP, so with `unique` an address is in only one. */
export class ExportLog {
  readonly emails = new Set<string>();
  rows = 0;
}

/** The CSV rows of these lists, list by list in batches, filtered in SQL; with `unique` each email once (first wins). */
async function* rowsOf(lists: ExportList[], q: ExportQuery, log: ExportLog): Chunks {
  for (const list of lists) {
    let after = -1;
    for (;;) {
      const batch = await exportsRepository.batch(list.id, after, BATCH, q);
      if (!batch.length) break;
      after = batch.at(-1)!.position;
      const out = batch.filter((r) => {
        const seen = log.emails.has(r.email);
        log.emails.add(r.email);
        return !q.unique || !seen;
      });
      log.rows += out.length;
      if (out.length)
        yield enc.encode(stringify(out.map((r) => q.columns.map((col) => safeCell(CELL[col](r, list))))));
    }
  }
}

/** One CSV with the rows of all lists. */
export async function* csvChunks(lists: ExportList[], q: ExportQuery, log: ExportLog): Chunks {
  yield header(q);
  yield* rowsOf(lists, q, log);
}

/** The category's name as a file name: only what file systems refuse is replaced, and no two entries are the same. */
function entryName(category: string, used: Set<string>): string {
  const safe =
    category
      .replace(/[\\/:*?"<>|\p{Cc}]+/gu, '_')
      .replace(/^[. ]+|[. ]+$/g, '')
      .slice(0, 100) || 'category';
  let name = `${safe}.csv`;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${safe} (${n}).csv`;
  used.add(name.toLowerCase());
  return name;
}

/** A ZIP with one CSV per category (its lists merged, in export order); a category without any row has no file. */
export async function* zipChunks(lists: ExportList[], q: ExportQuery, log: ExportLog): Chunks {
  const ready: Uint8Array[] = [];
  const zip = new Zip((err, data) => {
    if (err) throw err;
    ready.push(data);
  });
  const used = new Set<string>();
  const byCategory = Map.groupBy(lists, (l) => l.category.id);
  for (const group of byCategory.values()) {
    let entry: ZipDeflate | undefined;
    for await (const chunk of rowsOf(group, q, log)) {
      if (!entry) {
        entry = new ZipDeflate(entryName(group[0]!.category.name, used), { level: 6 });
        zip.add(entry);
        entry.push(header(q));
      }
      entry.push(chunk);
      yield* ready.splice(0);
    }
    entry?.push(new Uint8Array(0), true);
    yield* ready.splice(0);
  }
  zip.end();
  yield* ready.splice(0);
}

/**
 * The chunks as a response body, made only as fast as the client reads. `onDone` runs once the last one was taken,
 * so never for a download that was cancelled or failed.
 */
export function toStream(chunks: Chunks, onDone: () => Promise<void>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(c) {
      try {
        const next = await chunks.next();
        if (!next.done) return c.enqueue(next.value);
        await onDone();
        c.close();
      } catch (err) {
        logger.error({ err }, 'export stream failed');
        c.error(err);
      }
    },
    cancel: async () => {
      await chunks.return();
    },
  });
}
