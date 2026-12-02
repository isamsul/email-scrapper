import 'server-only';
import { forbidden, redirect } from 'next/navigation';
import { connection } from 'next/server';
import type { SessionUser } from '@/modules/users/users.types';
import { auth } from './auth';

/** The signed-in user of this request, or null. Reads the session cookie: call it inside a Suspense boundary. */
export async function getSessionUser(): Promise<SessionUser | null> {
  // Opt into request time first: auth() draws random values before it reads the cookies, which Next.js
  // rejects while prerendering the static shell.
  await connection();
  const s = await auth();
  const u = s?.user;
  return u?.id ? { id: u.id, email: u.email, name: u.name, role: u.role } : null;
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) redirect('/login');
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role !== 'ADMIN') forbidden();
  return u;
}
