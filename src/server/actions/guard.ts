import 'server-only';
import { getSessionUser } from '@/modules/auth/session';
import type { SessionUser } from '@/modules/users/users.types';
import { AppError } from '@/server/errors';

/** Server Functions are public endpoints: each one checks the session itself, whatever the proxy did. */
export async function actionUser(admin = false): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw AppError.unauthorized();
  if (admin && user.role !== 'ADMIN') throw AppError.forbidden();
  return user;
}
