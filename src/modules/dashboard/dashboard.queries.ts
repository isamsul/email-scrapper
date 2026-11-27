import 'server-only';
import { apiQuery } from '@/server/api-query';
import type { StatsDto } from './dashboard.service';

export const getStats = () => apiQuery<StatsDto>('/stats');
