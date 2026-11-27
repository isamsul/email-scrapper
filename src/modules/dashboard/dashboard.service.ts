import 'server-only';
import { healthService } from '@/modules/health/health.service';
import { prisma } from '@/server/db';

export interface StatsDto {
  lists: number;
  sites: number;
  emails: number;
  categories: number;
  jobs: Record<string, number>;
  workers: number;
}

/** Counts for the overview page. Email and site totals come from the lists' cached counters (no table scans). */
export const dashboardService = {
  async stats(): Promise<StatsDto> {
    const [agg, categories, jobs, health] = await Promise.all([
      prisma.list.aggregate({ _count: { _all: true }, _sum: { siteCount: true, emailCount: true } }),
      prisma.category.count(),
      prisma.scrapeJob.groupBy({ by: ['status'], _count: { _all: true } }),
      healthService.report(),
    ]);
    return {
      lists: agg._count._all,
      sites: agg._sum.siteCount ?? 0,
      emails: agg._sum.emailCount ?? 0,
      categories,
      jobs: Object.fromEntries(jobs.map((j) => [j.status, j._count._all])),
      workers: health.workers,
    };
  },
};
