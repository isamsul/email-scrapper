import 'server-only';
import { auditService } from '@/modules/audit';
import { categoriesService } from '@/modules/categories';
import { jobsService } from '@/modules/jobs';
import type { SessionUser } from '@/modules/users/users.types';
import { AppError } from '@/server/errors';
import type { PageMeta, Paginated } from '@/server/http/contract';
import { importLists } from './lists.import';
import { listsRepository } from './lists.repository';
import { planAction } from './lists.rules';
import type {
  BulkActionInput,
  BulkTarget,
  EmailListQuery,
  ImportOptions,
  ListListQuery,
  SiteListQuery,
} from './lists.schema';
import { listFilterSchema, MAX_BULK_MATCHING } from './lists.schema';
import type {
  BulkResult,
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
  uploadedAt: l.uploadedAt.toISOString(),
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

  /** The ticked ids, or every list matching the filters (refused above MAX_BULK_MATCHING). */
  async targetIds(target: BulkTarget): Promise<number[]> {
    if (target.ids) return target.ids;
    const ids = await listsRepository.idsMatching(
      target.filter ?? listFilterSchema.parse({}),
      MAX_BULK_MATCHING,
    );
    if (!ids.length) throw AppError.conflict('No list matches the current filters.');
    if (ids.length > MAX_BULK_MATCHING)
      throw AppError.badRequest(
        `More than ${MAX_BULK_MATCHING.toLocaleString()} lists match. Narrow the filters first.`,
      );
    return ids;
  },

  /**
   * One action on several lists, one after the other. A list it does not apply to (nothing to retry, a job is
   * already active, deleted meanwhile) is skipped with its reason; it never fails the others.
   */
  async bulk(
    target: BulkTarget,
    action: BulkActionInput['action'],
    actor: SessionUser,
    ip: string,
  ): Promise<BulkResult> {
    const ids = await this.targetIds(target);
    const result: BulkResult = { done: 0, skipped: [] };
    for (const id of ids) {
      let name = `List ${id}`;
      try {
        const list = await this.get(id);
        name = list.name;
        if (action === 'cancel') {
          if (!list.activeJobId) throw AppError.conflict('no active job');
          await jobsService.cancel(list.activeJobId, actor, ip);
        } else {
          const plan = planAction(list, action);
          if ('skip' in plan) throw AppError.conflict(plan.skip);
          await jobsService.enqueue(
            { listId: id, kind: plan.kind, rescrape: plan.rescrape, priority: 0 },
            actor,
            ip,
          );
        }
        result.done += 1;
      } catch (err) {
        if (!(err instanceof AppError)) throw err;
        result.skipped.push({ id, name, reason: err.message });
      }
    }
    await auditService.record({
      actorId: actor.id,
      action: 'list.bulk',
      meta: { action, ...(target.ids ? { ids } : { matching: ids.length }), done: result.done },
      ip,
    });
    return result;
  },

  /**
   * Moves several lists to a category. One that is already there, or whose name that category already has (list names
   * are unique in a category), stays where it is and is reported with the reason.
   */
  async bulkCategory(
    target: BulkTarget,
    categoryId: number,
    actor: SessionUser,
    ip: string,
  ): Promise<BulkResult> {
    const category = await categoriesService.require(categoryId);
    const ids = await this.targetIds(target);
    const lists = new Map((await listsRepository.namesOf(ids)).map((l) => [l.id, l]));
    const taken = await listsRepository.namesTaken(
      categoryId,
      [...lists.values()].map((l) => l.name),
    );
    const move: number[] = [];
    const skipped: BulkResult['skipped'] = [];
    for (const id of ids) {
      const list = lists.get(id);
      const skip = (reason: string) => skipped.push({ id, name: list?.name ?? `List ${id}`, reason });
      if (!list) skip('deleted meanwhile');
      else if (list.categoryId === categoryId) skip(`already in ${category.name}`);
      else if (taken.has(list.name)) skip(`${category.name} already has a list of the same name`);
      else {
        taken.add(list.name); // two of the selected lists can share a name
        move.push(id);
      }
    }
    if (move.length) await listsRepository.setCategory(move, categoryId);
    await auditService.record({
      actorId: actor.id,
      action: 'list.bulk',
      meta: {
        action: 'category',
        category: category.name,
        ...(target.ids ? { ids } : { matching: ids.length }),
        done: move.length,
      },
      ip,
    });
    return { done: move.length, skipped };
  },

  /** Deletes several lists; one with an active job (or already gone) is skipped with its reason. */
  async bulkDelete(target: BulkTarget, actor: SessionUser, ip: string): Promise<BulkResult> {
    const ids = await this.targetIds(target);
    const result: BulkResult = { done: 0, skipped: [] };
    for (const id of ids) {
      let name = `List ${id}`;
      try {
        name = (await this.get(id)).name;
        await this.delete(id, actor, ip);
        result.done += 1;
      } catch (err) {
        if (!(err instanceof AppError)) throw err;
        result.skipped.push({ id, name, reason: err.message });
      }
    }
    return result;
  },
};
