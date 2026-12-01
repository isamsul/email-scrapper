import 'server-only';
import { QueryBuilder } from 'query-builder-prisma';
import { prisma } from '@/server/db';
import { pickSort } from '@/server/http/contract';
import type { UserListQuery } from './users.schema';
import type { Role } from './users.types';

export const userSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  active: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

const SORTABLE = ['createdAt', 'name', 'email', 'lastLoginAt'] as const;

/** Data access for users. Nothing else reads or writes the users table. */
export const usersRepository = {
  list(query: UserListQuery) {
    return new QueryBuilder(prisma.user, { dialect: 'postgresql' })
      .search({ searchText: query.q, fields: ['email', 'name'] })
      .filter({ role: query.role, active: query.active })
      .sortBy({ sortBy: pickSort(query.sort, SORTABLE, 'createdAt'), sortOrder: query.order })
      .paginate({ page: query.page, limit: query.limit })
      .select(userSelect)
      .executeWithMeta();
  },

  findById: (id: string) => prisma.user.findUnique({ where: { id }, select: userSelect }),

  findByEmailWithHash: (email: string) =>
    prisma.user.findUnique({
      where: { email },
      select: { ...userSelect, passwordHash: true, sessionVersion: true },
    }),

  findHashById: (id: string) => prisma.user.findUnique({ where: { id }, select: { passwordHash: true } }),

  /** What the session check needs, every few minutes per signed-in user. */
  findSessionState: (id: string) =>
    prisma.user.findUnique({
      where: { id },
      select: { active: true, sessionVersion: true, role: true, name: true, email: true },
    }),

  create: (data: { email: string; name: string; role: Role; passwordHash: string }) =>
    prisma.user.create({ data, select: userSelect }),

  update: (id: string, data: { name?: string; email?: string; role?: Role; active?: boolean }) =>
    prisma.user.update({ where: { id }, data, select: userSelect }),

  setPassword: (id: string, passwordHash: string) =>
    prisma.user.update({
      where: { id },
      data: { passwordHash, sessionVersion: { increment: 1 } },
      select: { id: true },
    }),

  bumpSessionVersion: (id: string) =>
    prisma.user.update({ where: { id }, data: { sessionVersion: { increment: 1 } }, select: { id: true } }),

  touchLogin: (id: string) =>
    prisma.user.update({ where: { id }, data: { lastLoginAt: new Date() }, select: { id: true } }),

  countActiveAdmins: () => prisma.user.count({ where: { role: 'ADMIN', active: true } }),
};
