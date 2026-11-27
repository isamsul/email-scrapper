import 'server-only';
import { forbidden, notFound, redirect } from 'next/navigation';
import { isAppError } from '@/server/errors';
import { api, type ApiRequest, type ApiResult } from './api-client';

/**
 * A read for a Server Component: the API call, with the API's auth answers turned into Next.js navigation
 * (sign in again, 403 page, 404 page). Other errors reach the nearest error.tsx.
 */
export async function apiQuery<T>(path: string, req?: ApiRequest): Promise<ApiResult<T>> {
  try {
    return await api<T>(path, req);
  } catch (err) {
    if (isAppError(err)) {
      if (err.code === 'UNAUTHORIZED') redirect('/login');
      if (err.code === 'FORBIDDEN') forbidden();
      if (err.code === 'NOT_FOUND') notFound();
    }
    throw err;
  }
}
