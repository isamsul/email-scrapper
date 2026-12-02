import 'server-only';
import { randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { auth } from '@/modules/auth/auth';
import type { Role, SessionUser } from '@/modules/users/users.types';
import { AppError, normalizeError } from '@/server/errors';
import { logger, withLogContext } from '@/server/logger';
import { clientIp } from '@/server/security/client-ip';
import { fail } from './response';

export type Access = 'public' | 'user' | 'admin';

export interface HandlerArgs<P> {
  req: NextRequest;
  params: Promise<P>;
  user: SessionUser | null;
  requestId: string;
  ip: string;
}

/** Same as HandlerArgs, for routes that require a signed-in user. */
export interface AuthedArgs<P> extends HandlerArgs<P> {
  user: SessionUser;
}

type RouteCtx<P> = { params: Promise<P> };

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF guard for cookie-authenticated writes: the server-side API client sends `x-api-client`, which a
 * cross-site form or script cannot set; a same-origin browser request (Origin = host) is accepted too.
 */
function assertSameOrigin(req: NextRequest): void {
  if (!UNSAFE.has(req.method) || req.headers.get('x-api-client') === 'server') return;
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (origin && host && URL.canParse(origin) && new URL(origin).host === host) return; // `Origin: null` fails the parse
  throw AppError.forbidden('Cross-site requests are not allowed.');
}

async function currentUser(): Promise<SessionUser | null> {
  const session = await auth();
  const u = session?.user;
  return u?.id ? { id: u.id, email: u.email, name: u.name, role: u.role as Role } : null;
}

function authorize(user: SessionUser | null, access: Access): void {
  if (access === 'public') return;
  if (!user) throw AppError.unauthorized();
  if (access === 'admin' && user.role !== 'ADMIN') throw AppError.forbidden();
}

/**
 * Wraps a route handler: request id, CSRF check, authentication and role check, structured logging and the
 * global error handler. Every thrown error is normalized (AppError, Zod, Prisma) into the error envelope;
 * stack traces never reach the client.
 */
export function handle<P = Record<string, never>>(
  fn: (args: AuthedArgs<P>) => Promise<Response>,
  access: Exclude<Access, 'public'>,
): (req: NextRequest, ctx: RouteCtx<P>) => Promise<Response>;
export function handle<P = Record<string, never>>(
  fn: (args: HandlerArgs<P>) => Promise<Response>,
  access: 'public',
): (req: NextRequest, ctx: RouteCtx<P>) => Promise<Response>;
export function handle<P>(fn: (args: AuthedArgs<P>) => Promise<Response>, access: Access) {
  return async (req: NextRequest, ctx: RouteCtx<P>): Promise<Response> => {
    const requestId = req.headers.get('x-request-id') ?? randomUUID();
    const started = Date.now();
    return withLogContext({ requestId, method: req.method, path: req.nextUrl.pathname }, async () => {
      try {
        assertSameOrigin(req);
        const user = access === 'public' ? null : await currentUser();
        authorize(user, access);
        const res = await fn({
          req,
          params: ctx.params,
          user: user as SessionUser,
          requestId,
          ip: clientIp(req.headers),
        });
        res.headers.set('x-request-id', requestId);
        logger.debug({ status: res.status, ms: Date.now() - started }, 'api request');
        return res;
      } catch (err) {
        const e = normalizeError(err);
        if (e.status >= 500) logger.error({ err: e.cause ?? err, code: e.code }, 'api request failed');
        else logger.info({ code: e.code, status: e.status }, 'api request rejected');
        return fail(e, requestId);
      }
    });
  };
}
