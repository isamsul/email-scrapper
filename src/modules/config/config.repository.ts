import 'server-only';
import { prisma } from '@/server/db';
import type { ScraperSettings } from './config.schema';

export const configRepository = {
  /** The singleton row; created with the defaults if the seed has not run. */
  get: () => prisma.scraperConfig.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} }),

  /** Optimistic update: only applies when `version` is still the stored one. Returns null on a lost race. */
  async update(settings: ScraperSettings, version: number, userId: string) {
    const res = await prisma.scraperConfig.updateMany({
      where: { id: 1, version },
      data: { ...settings, version: { increment: 1 }, updatedBy: userId },
    });
    return res.count ? prisma.scraperConfig.findUniqueOrThrow({ where: { id: 1 } }) : null;
  },
};
