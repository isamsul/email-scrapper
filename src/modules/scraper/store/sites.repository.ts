import type { SiteState } from '@/generated/prisma/enums';
import { prisma, type Prisma } from '@/server/db';
import type { SiteResult } from '../engine/crawler';
import type { BusinessNameRow, Row } from '../engine/output';
import { siteColumns, toSiteResult, type StoredSiteRow } from './codec';

export interface ListSiteRow extends StoredSiteRow {
  id: number;
  position: number;
  inputName: string | null;
  state: SiteState;
  jobId: number | null;
  crashes: number;
}

const siteSelect = {
  id: true,
  position: true,
  url: true,
  inputName: true,
  state: true,
  jobId: true,
  crashes: true,
  finalUrl: true,
  business: true,
  pages: true,
  reused: true,
  usedBrowser: true,
  rateLimited: true,
  budgetQueued: true,
  capQueued: true,
  error: true,
  errorDetail: true,
  emails: true,
  resume: true,
} as const;

const EMAIL_ROWS_PER_INSERT = 5_000;

/** The worker's access to list_sites and list_emails. */
export const sitesRepository = {
  /** Every input site of a list, in input order, with its stored result. */
  listSites: (listId: number): Promise<ListSiteRow[]> =>
    prisma.listSite.findMany({ where: { listId }, orderBy: { position: 'asc' }, select: siteSelect }),

  toResult: (row: ListSiteRow): SiteResult => toSiteResult(row),

  /** Stores one finished site (one statement, durable when it returns). A failure with nothing found is FAILED. */
  async save(siteId: number, jobId: number, r: SiteResult): Promise<void> {
    const c = siteColumns(r);
    const state: SiteState = r.error && !r.emails.length ? 'FAILED' : 'DONE';
    await prisma.listSite.update({
      where: { id: siteId },
      data: {
        ...c,
        emails: c.emails as Prisma.InputJsonValue,
        state,
        jobId,
        scrapedAt: new Date(),
        crashes: 0,
      },
    });
  },

  /** A crawl of the site begins. The mark stays when the worker dies, which is how the next attempt knows of it. */
  async began(siteId: number): Promise<void> {
    await prisma.listSite.update({
      where: { id: siteId },
      data: { crashes: { increment: 1 } },
      select: { id: true },
    });
  },

  /** The crawl was stopped on purpose (pause, cancel, shutdown): it doesn't count against the site. */
  async stopped(siteId: number): Promise<void> {
    await prisma.listSite.updateMany({
      where: { id: siteId, crashes: { gt: 0 } },
      data: { crashes: { decrement: 1 } },
    });
  },

  /** Leaves a site with an earlier result as it is and marks it handled by this job. */
  async keep(siteId: number, jobId: number): Promise<void> {
    await prisma.listSite.update({
      where: { id: siteId },
      data: { jobId, crashes: 0 },
      select: { id: true },
    });
  },

  /** Names of every stored business, oldest first, for naming another company's emails. */
  businessNames: async (): Promise<BusinessNameRow[]> => {
    const rows = await prisma.$queryRaw<
      BusinessNameRow[]
    >`SELECT url AS site, COALESCE(final_url, url) AS "finalUrl", business
      FROM list_sites WHERE state <> 'PENDING' AND business IS NOT NULL AND business <> '' ORDER BY scraped_at NULLS FIRST, id`;
    return rows;
  },

  /** Replaces the output rows of a list in one transaction, and records the counts on the list. */
  async replaceOutput(listId: number, rows: Row[], summary: object): Promise<void> {
    await prisma.$transaction(
      async (tx) => {
        await tx.listEmail.deleteMany({ where: { listId } });
        for (let i = 0; i < rows.length; i += EMAIL_ROWS_PER_INSERT) {
          await tx.listEmail.createMany({
            data: rows.slice(i, i + EMAIL_ROWS_PER_INSERT).map(([name, email, website, link], j) => ({
              listId,
              position: i + j,
              name,
              email,
              website,
              link,
            })),
          });
        }
        await tx.list.update({ where: { id: listId }, data: { emailCount: rows.length, summary } });
      },
      { timeout: 120_000, maxWait: 10_000 },
    );
  },

  setListStatus: (listId: number, status: 'IDLE' | 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED') =>
    prisma.list.update({ where: { id: listId }, data: { status }, select: { id: true } }),

  listName: (listId: number) =>
    prisma.list.findUnique({
      where: { id: listId },
      select: { name: true, category: { select: { name: true } } },
    }),
};
