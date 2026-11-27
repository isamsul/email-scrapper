import type { ScraperSettings } from './config.schema';

export interface ScraperConfigDto extends ScraperSettings {
  version: number;
  updatedAt: string;
  updatedBy: string | null;
}
