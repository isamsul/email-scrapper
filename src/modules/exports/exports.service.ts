import 'server-only';
import { stringify } from 'csv-stringify/sync';
import { auditService } from '@/modules/audit';
import { keepEmail, type SuffixFilter } from '@/modules/scraper/engine/filter';
import { compareInputs } from '@/modules/scraper/engine/order';
import { safeCell } from '@/modules/scraper/engine/cells';
import type { SessionUser } from '@/modules/users/users.types';
import { AppError } from '@/server/errors';
import { logger } from '@/server/logger';
import { exportsRepository } from './exports.repository';
import type { ExportQuery } from './exports.schema';

const BATCH = 2_000;
const HEADER = stringify([['name', 'email', 'website', 'link']]);

interface ExportList {
  id: number;
  name: string;
  category: { name: string };
}

async function resolveLists(q: ExportQuery): Promise<ExportList[]> {
  const lists = q.lists.length
    ? await exportsRepository.listsByIds(q.lists)
    : await exportsRepository.listsOfCategory(q.categoryId!);
  if (!lists.length) throw AppError.notFound('Lists to export');
  return lists.sort(
    (a, b) => a.category.name.localeCompare(b.category.name) || compareInputs(a.name, b.name),
  );
}

/** `healthcare.unique.include-suffix-au.csv`: says what the file holds. */
function fileName(lists: ExportList[], q: ExportQuery): string {
  const base =
    lists.length === 1 ? lists[0]!.name : q.categoryId ? lists[0]!.category.name : `${lists.length}-lists`;
  const parts = [
    base,
    q.unique ? 'unique' : '',
    q.generic ? 'generic' : '',
    q.include.length ? `incl-${q.include.join('-')}` : '',
    q.exclude.length ? `excl-${q.exclude.join('-')}` : '',
  ];
  return `${parts
    .filter(Boolean)
    .join('.')
    .replace(/[^\w.-]+/g, '_')
    .slice(0, 150)}.csv`;
}

/** Streams the CSV: each list's rows in order, filtered by suffix; with `unique` each email once (first wins). */
function csvStream(
  lists: ExportList[],
  q: ExportQuery,
  onDone: (rows: number) => void,
): ReadableStream<Uint8Array> {
  const filter: SuffixFilter = { include: q.include, exclude: q.exclude, generic: q.generic };
  const filtering = !!(filter.include.length || filter.exclude.length || filter.generic);
  const seen = new Set<string>();
  const enc = new TextEncoder();
  let li = 0;
  let after = -1;
  let rows = 0;
  return new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(enc.encode(HEADER)),
    async pull(c) {
      try {
        for (;;) {
          const list = lists[li];
          if (!list) {
            onDone(rows);
            return c.close();
          }
          const batch = await exportsRepository.batch(list.id, after, BATCH);
          if (!batch.length) {
            li++;
            after = -1;
            continue;
          }
          after = batch.at(-1)!.position;
          const out = batch.filter(
            (r) =>
              (!filtering || keepEmail(r.email, filter)) &&
              (!q.unique || (!seen.has(r.email) && seen.add(r.email))),
          );
          rows += out.length;
          if (out.length)
            return c.enqueue(
              enc.encode(stringify(out.map((r) => [r.name, r.email, r.website, r.link].map(safeCell)))),
            );
        }
      } catch (err) {
        logger.error({ err }, 'export stream failed');
        c.error(err);
      }
    },
  });
}

export const exportsService = {
  async csv(
    q: ExportQuery,
    actor: SessionUser,
    ip: string,
  ): Promise<{ stream: ReadableStream<Uint8Array>; fileName: string }> {
    const lists = await resolveLists(q);
    const name = fileName(lists, q);
    const stream = csvStream(lists, q, (rows) => {
      void auditService.record({
        actorId: actor.id,
        action: 'export.csv',
        target: name,
        meta: { lists: lists.map((l) => l.id), rows },
        ip,
      });
    });
    return { stream, fileName: name };
  },
};
