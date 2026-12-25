import 'server-only';
import { QueryBuilder } from 'query-builder-prisma';
import { uploadRange } from '@/lib/date-range';
import { prisma, type Prisma } from '@/server/db';
import { pickSort, type PageMeta } from '@/server/http/contract';
import type { EmailListQuery, ListFilter, ListListQuery, SiteListQuery } from './lists.schema';

export const listSelect = {
  id: true,
  name: true,
  categoryId: true,
  sourceFile: true,
  siteCount: true,
  emailCount: true,
  status: true,
  summary: true,
  uploadedAt: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { name: true } },
} as const;

export type ListRow = Prisma.ListGetPayload<{ select: typeof listSelect }>;
type ListPage = { data: ListRow[]; meta: PageMeta };

const LIST_SORT = ['createdAt', 'uploadedAt', 'updatedAt', 'name', 'siteCount', 'emailCount'] as const;
const SITE_SORT = ['position', 'emailCount', 'pages', 'scrapedAt'] as const;

export interface NewSite {
  url: string;
  siteKey: string;
  inputName: string | null;
}

/** The lists a search and filters match (shared by the table and "select all matching"). */
const matching = (f: ListFilter): Prisma.ListWhereInput => ({
  ...(f.categoryId ? { categoryId: { in: f.categoryId } } : {}),
  ...(f.status ? { status: f.status } : {}),
  uploadedAt: uploadRange(f),
  ...(f.q
    ? {
        OR: [
          { name: { contains: f.q, mode: 'insensitive' } },
          { sourceFile: { contains: f.q, mode: 'insensitive' } },
        ],
      }
    : {}),
});

export const listsRepository = {
  /** query-builder-prisma types nested selects structurally as `unknown`; the rows are exactly ListRow. */
  list: (q: ListListQuery): Promise<ListPage> =>
    new QueryBuilder(prisma.list)
      .where(matching(q))
      .sortBy({ sortBy: pickSort(q.sort, LIST_SORT, 'createdAt'), sortOrder: q.order })
      .paginate({ page: q.page, limit: q.limit })
      .select(listSelect)
      .executeWithMeta() as Promise<ListPage>,

  /** Ids of the lists matching the filters, newest first; asks for one more than `take` so the caller can tell it was exceeded. */
  async idsMatching(f: ListFilter, take: number): Promise<number[]> {
    const rows = await prisma.list.findMany({
      where: matching(f),
      select: { id: true },
      orderBy: { createdAt: 'desc' },
      take: take + 1,
    });
    return rows.map((r) => r.id);
  },

  findById: (id: number) => prisma.list.findUnique({ where: { id }, select: listSelect }),

  stateCounts: (listId: number) =>
    prisma.listSite.groupBy({ by: ['state'], where: { listId }, _count: { _all: true } }),

  sites: (listId: number, q: SiteListQuery) =>
    new QueryBuilder(prisma.listSite)
      .where({ listId })
      .search({ searchText: q.q, fields: ['url', 'business', 'inputName'] })
      .filter({ state: q.state })
      .sortBy({ sortBy: pickSort(q.sort, SITE_SORT, 'position'), sortOrder: q.order })
      .paginate({ page: q.page, limit: q.limit })
      .select({
        id: true,
        position: true,
        url: true,
        inputName: true,
        state: true,
        business: true,
        pages: true,
        emailCount: true,
        usedBrowser: true,
        error: true,
        errorDetail: true,
        scrapedAt: true,
      })
      .executeWithMeta(),

  emails: (listId: number, q: EmailListQuery) =>
    new QueryBuilder(prisma.listEmail)
      .where({ listId })
      .search({ searchText: q.q, fields: ['email', 'name', 'website'] })
      .sortBy({ sortBy: 'position', sortOrder: q.order })
      .paginate({ page: q.page, limit: q.limit })
      .select({ position: true, email: true, name: true, website: true, link: true })
      .executeWithMeta(),

  findByName: (categoryId: number, name: string) =>
    prisma.list.findUnique({ where: { categoryId_name: { categoryId, name } }, select: { id: true } }),

  /**
   * Creates the list (or adds to the one of that name) with its sites in one transaction. Sites already in
   * the list (same site key) are left alone. Its upload date becomes now when the file brought new sites. Returns
   * the list id and how many sites were added.
   */
  upsertWithSites: (input: {
    categoryId: number;
    name: string;
    sourceFile: string;
    createdBy: string;
    sites: NewSite[];
  }) =>
    prisma.$transaction(
      async (tx) => {
        const list = await tx.list.upsert({
          where: { categoryId_name: { categoryId: input.categoryId, name: input.name } },
          create: {
            categoryId: input.categoryId,
            name: input.name,
            sourceFile: input.sourceFile,
            createdBy: input.createdBy,
          },
          update: { sourceFile: input.sourceFile },
          select: { id: true },
        });
        const agg = await tx.listSite.aggregate({
          where: { listId: list.id },
          _max: { position: true },
          _count: { _all: true },
        });
        const start = (agg._max.position ?? -1) + 1;
        const res = await tx.listSite.createMany({
          data: input.sites.map((s, i) => ({
            listId: list.id,
            position: start + i,
            url: s.url,
            siteKey: s.siteKey,
            inputName: s.inputName,
          })),
          skipDuplicates: true,
        });
        await tx.list.update({
          where: { id: list.id },
          data: {
            siteCount: agg._count._all + res.count,
            ...(res.count ? { uploadedAt: new Date() } : {}),
          },
        });
        return { listId: list.id, added: res.count, existed: agg._count._all > 0 };
      },
      { timeout: 60_000 },
    ),

  /** What a move to another category has to know about each list. */
  namesOf: (ids: number[]) =>
    prisma.list.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, categoryId: true } }),

  /** Which of these names the category already has. */
  async namesTaken(categoryId: number, names: string[]): Promise<Set<string>> {
    const rows = await prisma.list.findMany({
      where: { categoryId, name: { in: names } },
      select: { name: true },
    });
    return new Set(rows.map((r) => r.name));
  },

  setCategory: (ids: number[], categoryId: number) =>
    prisma.list.updateMany({ where: { id: { in: ids } }, data: { categoryId } }),

  delete: (id: number) => prisma.list.delete({ where: { id }, select: { id: true } }),
};
