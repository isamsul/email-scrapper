import 'server-only';
import { cookies, headers } from 'next/headers';
import { AppError, type ErrorCode } from '@/server/errors';
import { internalApiUrl } from '@/server/env';
import { API_VERSION, type ApiResponse, type PageMeta } from '@/server/http/contract';

type Query = Record<string, string | number | boolean | undefined | null>;

export interface ApiRequest {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  body?: unknown;
  form?: FormData;
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta;
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`/api/${API_VERSION}${path}`, internalApiUrl());
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  return url.toString();
}

/** The incoming request's session cookie and client address, forwarded so the API sees the same user. */
async function forwardedHeaders(): Promise<Headers> {
  const [jar, incoming] = await Promise.all([cookies(), headers()]);
  const h = new Headers({ 'x-api-client': 'server', accept: 'application/json' });
  const cookie = jar.toString();
  if (cookie) h.set('cookie', cookie);
  for (const name of ['x-forwarded-for', 'x-real-ip', 'x-request-id', 'user-agent']) {
    const v = incoming.get(name);
    if (v) h.set(name, v);
  }
  return h;
}

/**
 * The server-side client of this app's own REST API. Server Components read through it and Server Actions
 * write through it, so every read and write passes the API's validation, auth and error handling
 * (ARCHITECTURE.md, ADR-001). Never imported by client code.
 */
export async function api<T>(path: string, req: ApiRequest = {}): Promise<ApiResult<T>> {
  const h = await forwardedHeaders();
  let body: BodyInit | undefined;
  if (req.form) body = req.form;
  else if (req.body !== undefined) {
    body = JSON.stringify(req.body);
    h.set('content-type', 'application/json');
  }
  let res: Response;
  try {
    res = await fetch(buildUrl(path, req.query), {
      method: req.method ?? 'GET',
      headers: h,
      body,
      cache: 'no-store',
    });
  } catch (cause) {
    throw new AppError({
      code: 'SERVICE_UNAVAILABLE',
      message: 'The API is not reachable right now.',
      cause,
    });
  }
  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!json) throw AppError.internal(new Error(`API ${path} answered ${res.status} without a JSON body`));
  if (!json.success) {
    const e = json.error;
    throw new AppError({
      code: e.code as ErrorCode,
      message: e.message,
      status: res.status,
      fieldErrors: e.fieldErrors,
      details: e.details,
    });
  }
  return { data: json.data, meta: json.meta };
}
