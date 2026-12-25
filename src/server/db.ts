import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { configQueryBuilder } from 'query-builder-prisma';
import { PrismaClient } from '@/generated/prisma/client';
import { env } from './env';

/**
 * The one Prisma client of the process, over node-postgres. Only repositories (and the worker's queue) use it.
 * In development the client survives hot reloads on globalThis so connections don't pile up.
 */
function createClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: env().DATABASE_URL,
    // The adapter reads timestamps as UTC whatever offset the server writes, so the session has to be UTC.
    options: '-c timezone=UTC',
    max: env().DB_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    keepAlive: true, // a half-open connection (DB failover, NAT drop) is noticed instead of hanging a query forever
    keepAliveInitialDelayMillis: 10_000,
    application_name: process.env.SERVICE_NAME ?? 'web',
  });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** The client, created on first use (so importing this module, e.g. during `next build`, needs no database env). */
function client(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient(); // kept across dev hot reloads
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const c = client();
    const value: unknown = Reflect.get(c, prop, c);
    return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(c) : value;
  },
});

// Global default for every QueryBuilder (the repositories' search/filter/pagination): PostgreSQL, so text search
// uses `mode: 'insensitive'`. Set once at start-up, here, because every repository imports this module first.
// Pure configuration (no connection), so it is safe at import time, unlike the client above.
configQueryBuilder({ dialect: 'postgresql' });

export type Db = PrismaClient;
export type { Prisma } from '@/generated/prisma/client';
