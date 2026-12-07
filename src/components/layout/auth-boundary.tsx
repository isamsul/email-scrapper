import type { ReactNode } from 'react';
import { getSessionUser } from '@/modules/auth/session';
import { AuthProvider } from '@/providers/auth-provider';

/**
 * Puts the session promise into the auth context without awaiting it. Render it inside a page, which sits under
 * its own `loading.tsx` Suspense, so that skeleton is the only fallback; never in the layout, where it would
 * show a blank screen or a second skeleton first.
 */
export function AuthBoundary({ children }: { children: ReactNode }) {
  return <AuthProvider userPromise={getSessionUser()}>{children}</AuthProvider>;
}
