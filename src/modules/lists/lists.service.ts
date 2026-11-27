import 'server-only';
import { auditService } from '@/modules/audit';
import { jobsService } from '@/modules/jobs';
import type { SessionUser } from '@/modules/users/users.types';
import { AppError } from '@/server/errors';
import type { PageMeta, Paginated } from '@/server/http/contract';
import { importLists } from './lists.import';
import { listsRepository } from './lists.repository';
import type { EmailListQuery, ImportOptions, ListListQuery, SiteListQuery } from './lists.schema';
import type {
  EmailRowDto,
  ImportFileReport,
  ListDetailDto,
  ListDto,
  ListSummaryDto,
  SiteDto,
} from './lists.types';

type Row = NonNullable<Awaited<ReturnType<typeof listsRepository.findById>>>;

const toDto = (l: Row): ListDto => ({
  id: l.id,
  name: l.name,
  categoryId: l.categoryId,
  categoryName: l.category.name,
  sourceFile: l.sourceFile,
  siteCount: l.siteCount,
  emailCount: l.emailCount,
  status: l.status,
  createdAt: l.createdAt.toISOString(),
  updatedAt: l.updatedAt.toISOString(),
});

export const listsService = {
  async list(q: ListListQuery): Promise<Paginated<ListDto>> {
    const { data, meta } = await listsRepository.list(q);
    return { items: data.map(toDto), meta: meta as PageMeta };
  },

  async get(id: number): Promise<ListDetailDto> {
    const l = await listsRepository.findById(id);
    if (!l) throw AppError.notFound('List');
    const [counts, active] = await Promise.all([
      listsRepository.stateCounts(id),
      jobsService.activeJobId(id),
    ]);
    const states = { PENDING: 0, DONE: 0, FAILED: 0 };
    for (const c of counts) states[c.state] = c._count._all;
    const s = l.summary as Partial<ListSummaryDto> | null;
    const summary = s?.text ? { text: s.text, counts: s.counts ?? {}, reasons: s.reasons ?? {} } : null;
    return { ...toDto(l), summary, states, activeJobId: active };
  },

  async sites(id: number, q: SiteListQuery): Promise<Paginated<SiteDto>> {
    const { data, meta } = await listsRepository.sites(id, q);
    const items = data.map((s) => ({ ...s, scrapedAt: s.scrapedAt?.toISOString() ?? null }));
    return { items, meta: meta as PageMeta };
  },

  async emails(id: number, q: EmailListQuery): Promise<Paginated<EmailRowDto>> {
    const { data, meta } = await listsRepository.emails(id, q);
    return { items: data, meta: meta as PageMeta };
  },

  async import(
    files: File[],
    opts: ImportOptions,
    actor: SessionUser,
    ip: string,
  ): Promise<ImportFileReport[]> {
    const reports = await importLists(files, opts, actor, ip);
    await auditService.record({
      actorId: actor.id,
      action: 'list.import',
      meta: { files: reports.map((r) => r.file) },
      ip,
    });
    return reports;
  },

  async delete(id: number, actor: SessionUser, ip: string): Promise<void> {
    const l = await this.get(id);
    if (l.activeJobId) throw AppError.conflict('Cancel the job of this list before deleting it.');
    await listsRepository.delete(id);
    await auditService.record({
      actorId: actor.id,
      action: 'list.delete',
      target: `list:${id}`,
      meta: { name: l.name },
      ip,
    });
  },
};
