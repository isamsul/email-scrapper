import 'server-only';
import { auditService } from '@/modules/audit';
import { compareInputs } from '@/modules/scraper/engine/order';
import type { SessionUser } from '@/modules/users/users.types';
import type { Paginated } from '@/server/http/contract';
import { AppError } from '@/server/errors';
import { logger } from '@/server/logger';
import { exportFileName, type ExportFormat } from './exports.filename';
import { exportsRepository } from './exports.repository';
import type { EmailListQuery, ExportFilter, ExportQuery } from './exports.schema';
import { csvChunks, ExportLog, toStream, zipChunks, type ExportList } from './exports.stream';
import type { EmailRowDto, ExportCountDto, ListOptionDto } from './exports.types';

/** The lists the filter covers, in export order (category, then list name as the CLI queues them). */
async function resolveLists(f: ExportFilter): Promise<ExportList[]> {
  const lists = await exportsRepository.scope(f);
  return lists.sort(
    (a, b) => a.category.name.localeCompare(b.category.name) || compareInputs(a.name, b.name),
  );
}

async function fileNameOf(lists: ExportList[], f: ExportFilter, format: ExportFormat): Promise<string> {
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
    exported: f.exported,
    uploadedFrom: f.uploadedFrom,
    uploadedTo: f.uploadedTo,
    format,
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
    const items = rows.map(({ total: _total, uploadedAt, exportedAt, ...row }) => ({
      ...row,
      uploadedAt: uploadedAt.toISOString(),
      exportedAt: exportedAt?.toISOString() ?? null,
    }));
    return {
      items,
      meta: { page: q.page, limit: q.limit, total, totalPage: Math.max(1, Math.ceil(total / q.limit)) },
    };
  },

  /** How many rows an export of this filter has. */
  async count(f: ExportFilter): Promise<ExportCountDto> {
    const ids = (await resolveLists(f)).map((l) => l.id);
    return ids.length ? exportsRepository.count(f, ids) : { rows: 0, lists: 0, categories: 0 };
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

  /**
   * The download: one CSV, or a ZIP with one CSV per category. Lists are always merged. Once it was read to the end
   * its addresses count as exported; a cancelled or failed download leaves no trace.
   */
  async download(
    format: ExportFormat,
    q: ExportQuery,
    actor: SessionUser,
    ip: string,
  ): Promise<{ stream: ReadableStream<Uint8Array>; fileName: string }> {
    const lists = await resolveLists(q);
    if (!lists.length) throw AppError.notFound('Lists to export');
    const fileName = await fileNameOf(lists, q, format);
    const log = new ExportLog();
    const chunks = format === 'zip' ? zipChunks(lists, q, log) : csvChunks(lists, q, log);
    const stream = toStream(chunks, async () => {
      // The user has every row by now, so a failure here must not break the file.
      await exportsRepository
        .recordExported(log.emails)
        .catch((err: unknown) => logger.error({ err, fileName }, 'exported emails were not recorded'));
      void auditService.record({
        actorId: actor.id,
        action: 'export.csv',
        target: fileName,
        meta: { format, lists: lists.map((l) => l.id), rows: log.rows, columns: q.columns },
        ip,
      });
    });
    return { stream, fileName };
  },
};
