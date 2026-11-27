'use server';

import { AuthError } from 'next-auth';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/server/actions/result';
import { runAction } from '@/server/actions/run-action';
import { AppError } from '@/server/errors';
import { auditService } from '@/modules/audit';
import { signIn, signOut } from './auth';
import { loginSchema, safeCallbackUrl } from './auth.schema';
import { getSessionUser } from './session';

/** Signs in with email and password; on success the browser goes to the page it came from. */
export async function loginAction(input: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  return runAction(loginSchema, input, async ({ email, password, callbackUrl }) => {
    const redirectTo = safeCallbackUrl(callbackUrl);
    try {
      await signIn('credentials', { email, password, redirect: false });
    } catch (err) {
      if (err instanceof AuthError) {
        const limited = (err as AuthError & { code?: string }).code === 'rate_limited';
        throw limited
          ? AppError.rateLimited(900)
          : AppError.unauthorized('The email or password is not correct.');
      }
      throw err;
    }
    return { data: { redirectTo } };
  });
}

export async function logoutAction(): Promise<void> {
  const user = await getSessionUser();
  if (user) await auditService.record({ actorId: user.id, action: 'auth.logout' });
  await signOut({ redirect: false });
  redirect('/login');
}
