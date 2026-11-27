import 'server-only';
import { apiQuery } from '@/server/api-query';
import type { ScraperConfigDto } from './config.types';

export const getConfig = () => apiQuery<ScraperConfigDto>('/config');
