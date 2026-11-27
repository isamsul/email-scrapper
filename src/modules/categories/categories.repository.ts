import 'server-only';
import { prisma } from '@/server/db';

const select = {
  id: true,
  name: true,
  slug: true,
  createdAt: true,
  _count: { select: { lists: true } },
} as const;

export const categoriesRepository = {
  all: () => prisma.category.findMany({ orderBy: { name: 'asc' }, select }),
  findById: (id: number) => prisma.category.findUnique({ where: { id }, select }),
  findByName: (name: string) => prisma.category.findUnique({ where: { name }, select }),
  create: (name: string, slug: string) => prisma.category.create({ data: { name, slug }, select }),
  delete: (id: number) => prisma.category.delete({ where: { id }, select: { id: true } }),
};
