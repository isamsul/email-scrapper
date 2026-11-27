import 'server-only';
import type { HealthReport } from '@/modules/health/health.service';
import { internalApiUrl } from './env';

/** GET /api/health through the API (it is public and outside /api/v1). */
export async function apiQueryRaw(): Promise<HealthReport> {
  const res = await fetch(new URL('/api/health', internalApiUrl()), { cache: 'no-store' });
  return (await res.json()) as HealthReport;
}
