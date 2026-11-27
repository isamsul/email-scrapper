import 'server-only';
import { apiQuery } from '@/server/api-query';
import type { JobDto } from './jobs.types';

export const getJobs = (q: Record<string, string>) => apiQuery<JobDto[]>('/jobs', { query: q });
export const getJobCounts = () => apiQuery<Record<string, number>>('/jobs/counts');
