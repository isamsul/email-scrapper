import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import type { EmailListQuery, ExportFilter } from './exports.schema';
import { EMAILS_FROM, filterConditions, where } from './exports.sql';
import type { EmailRowDto } from './exports.types';

const KEY: Record<Exclude<EmailListQuery['sort'], 'default'>, (t: string) => string> = {
  email: (t) => `${t}.email COLLATE "C"`,
  name: (t) => `${t}.sname`,
  list: (t) => `${t}.rank`,
};

/** `ORDER BY` of the table on the rows named `t`: the export order (category, list, position) unless a column is chosen. */
function orderBy(sort: EmailListQuery['sort'], order: EmailListQuery['order'], t: string): Prisma.Sql {
  const dir = order === 'desc' ? 'DESC' : 'ASC';
  const sql =
    sort === 'default'
      ? `${t}.rank ${dir}, ${t}.position ${dir}`
      : `${KEY[sort](t)} ${dir}, ${t}.rank, ${t}.position`;
  return Prisma.raw(sql); // built from the fixed names above, never from input
}

/**
 * The filtered rows of the chosen lists (`ids`, in export order) as a narrow CTE named `p` (the keys of each row,
 * not its text): with `unique`, the first row of each address in that order, like the CSV keeps it. `sname` is
 * there only when the table is sorted by name. Sorting by `COLLATE "C"` is what keeps the de-duplication fast.
 */
function picked(f: ExportFilter, ids: number[], withName = false): Prisma.Sql {
  const name = withName ? Prisma.sql`, lower(e.name) AS sname` : Prisma.empty;
  const cols = withName
    ? Prisma.sql`list_id, position, rank, email, sname`
    : Prisma.sql`list_id, position, rank, email`;
  const base = Prisma.sql`SELECT e.list_id, e.position, e.email, u.rank${name}
    FROM ${EMAILS_FROM} JOIN unnest(${ids}::int[]) WITH ORDINALITY u(id, rank) ON u.id = e.list_id
    ${where(filterConditions(f))}`;
  return f.unique
    ? Prisma.sql`WITH b AS (${base}), p AS (SELECT DISTINCT ON (email COLLATE "C") ${cols} FROM b ORDER BY email COLLATE "C", rank, position)`
    : Prisma.sql`WITH p AS (${base})`;
}

export const exportsRepository = {
  /** The lists in scope: those picked by id and in the categories (each only when given). */
  scope: (lists: number[], categoryIds: number[]) =>
    prisma.list.findMany({
      where: {
        ...(lists.length ? { id: { in: lists } } : {}),
        ...(categoryIds.length ? { categoryId: { in: categoryIds } } : {}),
      },
      select: { id: true, name: true, category: { select: { name: true } } },
    }),

  categoryNames: (ids: number[]) =>
    prisma.category.findMany({ where: { id: { in: ids } }, select: { name: true } }),

  /** Every list, for the list picker. */
  listOptions: () =>
    prisma.list.findMany({
      select: { id: true, name: true, categoryId: true, category: { select: { name: true } } },
      orderBy: [{ category: { name: 'asc' } }, { name: 'asc' }],
    }),

  /** One page of the table, with how many rows the filter has (0 when the page is past the end). */
  page: async (f: EmailListQuery, ids: number[]) => {
    const rows = await prisma.$queryRaw<
      (EmailRowDto & { total: number })[]
    >`${picked(f, ids, f.sort === 'name')}
      SELECT e.position, e.email, e.name, e.website, e.link, l.id AS "listId", l.name AS "listName",
        c.name AS "categoryName", s.total
      FROM (SELECT p.*, (count(*) OVER ())::int AS total FROM p ORDER BY ${orderBy(f.sort, f.order, 'p')}
            LIMIT ${f.limit} OFFSET ${(f.page - 1) * f.limit}) s
      JOIN list_emails e ON e.list_id = s.list_id AND e.position = s.position
      JOIN lists l ON l.id = s.list_id JOIN categories c ON c.id = l.category_id
      ORDER BY ${orderBy(f.sort, f.order, 's')}`;
    return rows;
  },

  /** How many rows the filter keeps, and from how many lists. */
  count: async (f: ExportFilter, ids: number[]) => {
    const [row] = await prisma.$queryRaw<{ rows: number; lists: number }[]>`${picked(f, ids)}
      SELECT count(*)::int AS rows, count(DISTINCT list_id)::int AS lists FROM p`;
    return row ?? { rows: 0, lists: 0 };
  },

  /** One batch of a list's rows after `after` (keyset pagination: flat memory for any size), already filtered. */
  batch: (listId: number, after: number, take: number, f: ExportFilter) =>
    prisma.$queryRaw<
      { position: number; name: string; email: string; website: string; link: string }[]
    >`SELECT e.position, e.name, e.email, e.website, e.link
      FROM ${EMAILS_FROM}
      ${where([Prisma.sql`e.list_id = ${listId}`, Prisma.sql`e.position > ${after}`, ...filterConditions(f)])}
      ORDER BY e.position LIMIT ${take}`,
};
