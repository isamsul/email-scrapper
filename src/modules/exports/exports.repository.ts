import 'server-only';
import { prisma } from '@/server/db';

export const exportsRepository = {
  listsByIds: (ids: number[]) =>
    prisma.list.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, category: { select: { name: true } } },
    }),

  listsOfCategory: (categoryId: number) =>
    prisma.list.findMany({
      where: { categoryId },
      select: { id: true, name: true, category: { select: { name: true } } },
    }),

  /** One batch of a list's output rows after `position` (keyset pagination: flat memory for any size). */
  batch: (listId: number, after: number, take: number) =>
    prisma.listEmail.findMany({
      where: { listId, position: { gt: after } },
      orderBy: { position: 'asc' },
      take,
      select: { position: true, name: true, email: true, website: true, link: true },
    }),
};
