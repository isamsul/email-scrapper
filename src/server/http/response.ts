import 'server-only';
import { NextResponse } from 'next/server';
import type { ApiFailure, ApiSuccess, PageMeta } from './contract';
import type { AppError } from '@/server/errors';

export function ok<T>(
  data: T,
  init?: { status?: number; meta?: PageMeta; headers?: HeadersInit },
): NextResponse<ApiSuccess<T>> {
  const body: ApiSuccess<T> = init?.meta ? { success: true, data, meta: init.meta } : { success: true, data };
  return NextResponse.json(body, { status: init?.status ?? 200, headers: init?.headers });
}

export const created = <T>(data: T) => ok(data, { status: 201 });

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export function fail(err: AppError, requestId?: string): NextResponse<ApiFailure> {
  const body: ApiFailure = {
    success: false,
    error: {
      code: err.code,
      message: err.message,
      fieldErrors: err.fieldErrors,
      details: err.details,
      requestId,
    },
  };
  const headers: Record<string, string> = {};
  if (err.code === 'RATE_LIMITED' && typeof err.details?.retryAfterSec === 'number')
    headers['Retry-After'] = String(err.details.retryAfterSec);
  return NextResponse.json(body, { status: err.status, headers });
}
