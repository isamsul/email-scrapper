'use client';

import { createContext, use, type ReactNode } from 'react';
import type { SessionUser } from '@/modules/users/users.types';

const AuthContext = createContext<Promise<SessionUser | null> | null>(null);

/**
 * Shares the signed-in user with Client Components. The server creates the promise inside a page's Suspense boundary
 * (its `loading.tsx`) and passes it without awaiting, so the page shell never waits for the session (Next.js Cache Components).
 */
export function AuthProvider({
  userPromise,
  children,
}: {
  userPromise: Promise<SessionUser | null>;
  children: ReactNode;
}) {
  return <AuthContext value={userPromise}>{children}</AuthContext>;
}

/** The signed-in user, or null. Suspends until the session is read. */
export function useAuth(): SessionUser | null {
  const p = use(AuthContext);
  if (!p) throw new Error('useAuth must be used inside <AuthProvider>');
  return use(p);
}

/** The signed-in user; throws when there is none (dashboard only). */
export function useUser(): SessionUser {
  const user = useAuth();
  if (!user) throw new Error('useUser needs a signed-in user');
  return user;
}

export const useIsAdmin = (): boolean => useAuth()?.role === 'ADMIN';
