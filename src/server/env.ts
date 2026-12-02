import 'server-only';
import { z } from 'zod';

/**
 * Every environment variable the app reads, validated once on first use (not at import time, so `next build`
 * runs without secrets). A bad value stops the process with a clear message instead of failing later.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  APP_URL: z.url().default('http://localhost:3000'),
  INTERNAL_API_URL: z.url().optional(),
  PORT: z.coerce.number().int().default(3000),
  // Required by the web app (checked by authSecret()); the worker, seed and scripts don't need it.
  AUTH_SECRET: z
    .string()
    .min(32, 'AUTH_SECRET must be at least 32 characters (openssl rand -base64 32)')
    .optional(),
  SESSION_MAX_AGE_HOURS: z.coerce.number().int().min(1).max(720).default(8),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).optional(),
  ADMIN_EMAIL: z.email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
});

/** Example values from .env.example that must never reach a production deployment. */
const PLACEHOLDER = /replace-with|change-me|^</i;

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (parsed.success && parsed.data.NODE_ENV === 'production') {
    const secret = parsed.data.AUTH_SECRET;
    if (secret && PLACEHOLDER.test(secret))
      throw new Error(
        'Invalid environment configuration:\n  AUTH_SECRET: still the example value; generate one with openssl rand -base64 32',
      );
  }
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/** Where server code reaches this app's own API: the container-local address, never the public URL. */
export const internalApiUrl = (): string => env().INTERNAL_API_URL ?? `http://127.0.0.1:${env().PORT}`;

/** The session signing secret; the web app can't start without it. */
export function authSecret(): string {
  const secret = env().AUTH_SECRET;
  if (!secret)
    throw new Error(
      'Invalid environment configuration:\n  AUTH_SECRET: required by the web app (openssl rand -base64 32)',
    );
  return secret;
}

export const isProduction = (): boolean => env().NODE_ENV === 'production';
