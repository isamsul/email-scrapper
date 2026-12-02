import 'server-only';
import NextAuth, { CredentialsSignin, type NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { usersRepository } from '@/modules/users/users.repository';
import { authSecret } from '@/server/env';
import { isAppError } from '@/server/errors';
import { logger } from '@/server/logger';
import { clientIp } from '@/server/security/client-ip';
import { baseAuthConfig, type AppClaims } from './auth.config';
import { loginSchema } from './auth.schema';
import { verifyCredentials } from './auth.service';

/** How often a session is checked against the database (deactivated user, "sign out everywhere"). */
const RECHECK_MS = 5 * 60_000;

class RateLimitedSignin extends CredentialsSignin {
  override code = 'rate_limited';
}

const credentials = Credentials({
  credentials: { email: { type: 'email' }, password: { type: 'password' } },
  async authorize(raw, request) {
    const parsed = loginSchema.safeParse(raw);
    if (!parsed.success) return null;
    try {
      const user = await verifyCredentials(
        parsed.data.email,
        parsed.data.password,
        clientIp(request.headers),
      );
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        sessionVersion: user.sessionVersion,
      };
    } catch (err) {
      if (isAppError(err) && err.code === 'RATE_LIMITED') throw new RateLimitedSignin();
      if (isAppError(err) && err.code === 'UNAUTHORIZED') return null;
      logger.error({ err }, 'sign-in failed');
      return null;
    }
  },
});

function config(): NextAuthConfig {
  authSecret(); // validate the environment (AUTH_SECRET present and long enough) before the first session is read
  const base = baseAuthConfig();
  return {
    ...base,
    providers: [credentials],
    callbacks: {
      ...base.callbacks,
      async jwt({ token: raw, user }) {
        const token = raw as typeof raw & AppClaims;
        if (user)
          return { ...token, uid: user.id, role: user.role, sv: user.sessionVersion, checkedAt: Date.now() };
        if (!token.uid) return null;
        const age = Date.now() - (token.checkedAt ?? 0);
        if (age >= 0 && age < RECHECK_MS) return token; // a checkedAt in the future is not trusted
        const state = await usersRepository.findSessionState(token.uid);
        if (!state || !state.active || state.sessionVersion !== token.sv) return null; // signed out
        return { ...token, role: state.role, name: state.name, email: state.email, checkedAt: Date.now() };
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => config());
