import { getToken } from 'next-auth/jwt';
import { NextResponse, type NextRequest } from 'next/server';
import { sessionCookie } from '@/modules/auth/auth.config';
import { applySecurityHeaders } from '@/server/security/headers';

/** Whether the request carries a valid (signed, unexpired) session token. No database: that check runs in the API. */
async function hasSession(req: NextRequest): Promise<boolean> {
  const { name, secure } = sessionCookie();
  if (!req.cookies.has(name)) return false;
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    cookieName: name,
    salt: name,
    secureCookie: secure,
  });
  return !!token?.sub || !!(token as { uid?: string } | null)?.uid;
}

/**
 * Runs before every page and API request: tags it with a request id (logs, error envelopes) and keeps
 * signed-out visitors out of the dashboard. API routes and Server Actions still check the session
 * themselves (handle(), actionUser()); this is the first line, not the only one.
 */
function withHeaders(res: NextResponse): NextResponse {
  applySecurityHeaders(res.headers);
  return res;
}

export async function proxy(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const { pathname, search } = req.nextUrl;
  const guarded = pathname.startsWith('/dashboard') || pathname === '/login' || pathname === '/';
  const signedIn = guarded ? await hasSession(req) : false;

  if (pathname.startsWith('/dashboard') && !signedIn) {
    const url = new URL('/login', req.nextUrl);
    url.searchParams.set('callbackUrl', pathname + search);
    return withHeaders(NextResponse.redirect(url));
  }
  // No landing page: the root is the dashboard when signed in and the sign-in page otherwise.
  if (pathname === '/')
    return withHeaders(NextResponse.redirect(new URL(signedIn ? '/dashboard' : '/login', req.nextUrl)));
  // The API rejected a validly signed cookie (password changed, signed out everywhere, deactivated): drop it,
  // otherwise /login and /dashboard would send the visitor back and forth.
  if (pathname === '/login' && req.nextUrl.searchParams.has('expired')) {
    const { name, secure } = sessionCookie();
    const res = NextResponse.next();
    res.cookies.set(name, '', { maxAge: 0, path: '/', httpOnly: true, sameSite: 'lax', secure });
    return withHeaders(res);
  }
  if (pathname === '/login' && signedIn)
    return withHeaders(NextResponse.redirect(new URL('/dashboard', req.nextUrl)));

  const headers = new Headers(req.headers);
  headers.set('x-request-id', requestId);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('x-request-id', requestId);
  applySecurityHeaders(res.headers);
  return res;
}

export const config = {
  matcher: [
    '/((?!api/auth|api/health|_next/static|_next/image|favicon.ico|icon|apple-icon|robots.txt|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|woff2)$).*)',
  ],
};
