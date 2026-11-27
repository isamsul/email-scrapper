import type { ReactNode } from 'react';
import { getSessionUser } from '@/modules/auth/session';
import { AuthProvider } from '@/providers/auth-provider';

/** Puts the session promise into the auth context without awaiting it (render inside a Suspense boundary). */
export function AuthBoundary({ children }: { children: ReactNode }) {
  return <AuthProvider userPromise={getSessionUser()}>{children}</AuthProvider>;
}
