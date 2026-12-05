import 'server-only';
import { stringify } from 'csv-stringify/sync';
import { auditService } from '@/modules/audit';
import { safeCell } from '@/modules/scraper/engine/cells';
import { compareInputs } from '@/modules/scraper/engine/order';
import type { SessionUser } from '@/modules/users/users.types';
import type { Paginated } from '@/server/http/contract';
import { AppError } from '@/server/errors';
import { logger } from '@/server/logger';
import { exportFileName } from './exports.filename';
import { exportsRepository } from './exports.repository';
import type { ExportColumn } from './exports.columns';
import type { EmailListQuery, ExportFilter, ExportQuery } from './exports.schema';
import type { EmailRowDto, ExportCountDto, ListOptionDto } from './exports.types';

const BATCH = 2_000;

interface ExportList {
  id: number;
  name: string;
  category: { name: string };
}

/** The lists the filter covers, in export order (category, then list name as the CLI queues them). */
async function resolveLists(f: ExportFilter): Promise<ExportList[]> {
  const lists = await exportsRepository.scope(f.lists, f.categoryId);
  return lists.sort(
    (a, b) => a.category.name.localeCompare(b.category.name) || compareInputs(a.name, b.name),
  );
}

async function fileNameOf(lists: ExportList[], f: ExportFilter): Promise<string> {
  const categories =
    !f.lists.length && f.categoryId.length ? await exportsRepository.categoryNames(f.categoryId) : [];
  return exportFileName({
    lists: lists.filter((l) => f.lists.includes(l.id)).map((l) => l.name),
    categories: categories.map((c) => c.name),
    q: f.q,
    unique: f.unique,
    generic: f.generic,
    include: f.include,
    exclude: f.exclude,
  });
}

type Row = { name: string; email: string; website: string; link: string };

const CELL: Record<ExportColumn, (r: Row, l: ExportList) => string> = {
  name: (r) => r.name,
  email: (r) => r.email,
  website: (r) => r.website,
  link: (r) => r.link,
  list: (_r, l) => l.name,
  category: (_r, l) => l.category.name,
};

/** Streams the CSV: each list's rows in order, filtered in SQL; with `unique` each email once (first wins). */
function csvStream(
  lists: ExportList[],
  q: ExportQuery,
  onDone: (rows: number) => void,
): ReadableStream<Uint8Array> {
  const seen = new Set<string>();
  const enc = new TextEncoder();
  let li = 0;
  let after = -1;
  let rows = 0;
  return new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(enc.encode(stringify([q.columns]))),
    async pull(c) {
      try {
        for (;;) {
          const list = lists[li];
          if (!list) {
            onDone(rows);
            return c.close();
          }
          const batch = await exportsRepository.batch(list.id, after, BATCH, q);
          if (!batch.length) {
            li++;
            after = -1;
            continue;
          }
          after = batch.at(-1)!.position;
          const out = batch.filter((r) => !q.unique || (!seen.has(r.email) && seen.add(r.email)));
          rows += out.length;
          if (out.length)
            return c.enqueue(
              enc.encode(stringify(out.map((r) => q.columns.map((col) => safeCell(CELL[col](r, list)))))),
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
  /** One page of the emails table. */
  async emails(q: EmailListQuery): Promise<Paginated<EmailRowDto>> {
    const ids = (await resolveLists(q)).map((l) => l.id);
    const rows = ids.length ? await exportsRepository.page(q, ids) : [];
    // A page past the end has no rows to read the total from (a hand-edited ?page=…).
    const total =
      rows[0]?.total ?? (ids.length && q.page > 1 ? (await exportsRepository.count(q, ids)).rows : 0);
    const items = rows.map(({ total: _total, ...row }) => row);
    return {
      items,
      meta: { page: q.page, limit: q.limit, total, totalPage: Math.max(1, Math.ceil(total / q.limit)) },
    };
  },

  /** How many rows an export of this filter has. */
  async count(f: ExportFilter): Promise<ExportCountDto> {
    const ids = (await resolveLists(f)).map((l) => l.id);
    return ids.length ? exportsRepository.count(f, ids) : { rows: 0, lists: 0 };
  },

  /** The lists the picker offers. */
  async listOptions(): Promise<ListOptionDto[]> {
    const lists = await exportsRepository.listOptions();
    return lists.map((l) => ({
      id: l.id,
      name: l.name,
      categoryId: l.categoryId,
      categoryName: l.category.name,
    }));
  },

  async csv(
    q: ExportQuery,
    actor: SessionUser,
    ip: string,
  ): Promise<{ stream: ReadableStream<Uint8Array>; fileName: string }> {
    const lists = await resolveLists(q);
    if (!lists.length) throw AppError.notFound('Lists to export');
    const name = await fileNameOf(lists, q);
    const stream = csvStream(lists, q, (rows) => {
      void auditService.record({
        actorId: actor.id,
        action: 'export.csv',
        target: name,
        meta: { lists: lists.map((l) => l.id), rows, columns: q.columns },
        ip,
      });
    });
    return { stream, fileName: name };
  },
};
