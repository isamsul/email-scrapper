import type { NextAuthConfig } from 'next-auth';
import type { Role } from '@/modules/users/users.types';

/**
 * The part of the Auth.js configuration that needs no database: cookies, session lifetime, pages and the
 * session shape. `proxy.ts` uses it alone (it must not load server-only modules); `auth.ts` extends it with the
 * credentials provider and the database re-check of the session.
 */

/** The claims this app keeps in the session token. */
export interface AppClaims {
  uid?: string;
  role?: Role;
  sv?: number;
  checkedAt?: number;
}

const secureCookies = (): boolean => (process.env.APP_URL ?? '').startsWith('https://');

/** The session cookie's name: `__Secure-` prefixed whenever the app runs on https. Shared with proxy.ts. */
export const sessionCookie = (): { name: string; secure: boolean } => {
  const secure = secureCookies();
  return { name: `${secure ? '__Secure-' : ''}scraper.session`, secure };
};

const maxAgeHours = (): number => Number(process.env.SESSION_MAX_AGE_HOURS) || 8;

export function baseAuthConfig(): NextAuthConfig {
  const { name, secure } = sessionCookie();
  return {
    secret: process.env.AUTH_SECRET,
    trustHost: true,
    useSecureCookies: secure,
    cookies: {
      sessionToken: {
        name,
        options: { httpOnly: true, sameSite: 'lax', path: '/', secure },
      },
    },
    session: { strategy: 'jwt', maxAge: maxAgeHours() * 3600, updateAge: 15 * 60 },
    pages: { signIn: '/login', error: '/login' },
    providers: [],
    callbacks: {
      session({ session, token: raw }) {
        const token = raw as typeof raw & AppClaims;
        if (token.uid) {
          session.user.id = token.uid;
          session.user.role = token.role ?? 'USER';
        }
        return session;
      },
    },
  };
}
