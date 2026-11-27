import 'server-only';
import { QueryBuilder } from 'query-builder-prisma';
import { prisma, type Prisma } from '@/server/db';
import type { ListQuery } from '@/server/http/contract';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  target?: string | null;
  meta?: Prisma.InputJsonValue;
  ip?: string | null;
}

export const auditRepository = {
  create: (e: AuditEntry) =>
    prisma.auditLog.create({
      data: {
        actorId: e.actorId,
        action: e.action,
        target: e.target ?? null,
        meta: e.meta,
        ip: e.ip ?? null,
      },
    }),

  list: (query: ListQuery) =>
    new QueryBuilder(prisma.auditLog, { dialect: 'postgresql' })
      .search({ searchText: query.q, fields: ['action', 'target'] })
      .sortBy({ sortBy: 'createdAt', sortOrder: query.order })
      .paginate({ page: query.page, limit: query.limit })
      .executeWithMeta(),

  deleteOlderThan: (cutoff: Date) => prisma.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } }),
};
