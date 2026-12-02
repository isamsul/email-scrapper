import 'server-only';
import { auditService } from '@/modules/audit';
import { usersRepository } from '@/modules/users/users.repository';
import { AppError } from '@/server/errors';
import { dummyHash, verifyPassword } from '@/server/security/password';
import { accountLimiter, loginLimiter } from '@/server/security/rate-limit';
import type { SessionUser } from '@/modules/users/users.types';

export interface VerifiedUser extends SessionUser {
  sessionVersion: number;
}

/**
 * Checks an email and password. Rate-limited per IP + email; an unknown email costs the same time as a wrong
 * password, and both give the same answer, so neither reveals which accounts exist.
 */
export async function verifyCredentials(email: string, password: string, ip: string): Promise<VerifiedUser> {
  const key = `${ip}:${email}`;
  const limit = loginLimiter.hit(key);
  // A second, looser limit per email alone stops one account being guessed from many addresses.
  const perAccount = accountLimiter.hit(email);
  if (!limit.allowed || !perAccount.allowed)
    throw AppError.rateLimited(Math.max(limit.retryAfterSec, perAccount.retryAfterSec));

  const user = await usersRepository.findByEmailWithHash(email);
  const valid = await verifyPassword(user?.passwordHash ?? (await dummyHash()), password);
  if (!user || !valid || !user.active) {
    await auditService.record({ actorId: user?.id ?? null, action: 'auth.login_failed', target: email, ip });
    throw AppError.unauthorized('The email or password is not correct.');
  }
  loginLimiter.reset(key);
  await usersRepository.touchLogin(user.id);
  await auditService.record({ actorId: user.id, action: 'auth.login', ip });
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    sessionVersion: user.sessionVersion,
  };
}
