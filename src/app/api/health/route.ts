import { NextResponse } from 'next/server';
import { healthService } from '@/modules/health/health.service';
import { handle } from '@/server/http/handle';

/** Liveness + readiness for Docker and monitors: 200 when the database answers, 503 when it doesn't. */
export const GET = handle(async () => {
  const report = await healthService.report();
  return NextResponse.json(report, {
    status: report.db.ok ? 200 : 503,
    headers: { 'cache-control': 'no-store' },
  });
}, 'public');
