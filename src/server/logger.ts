import { AsyncLocalStorage } from 'node:async_hooks';
import pino from 'pino';

/**
 * The structured logger shared by the web app, the worker and the scraper engine: JSON lines on stdout
 * (Docker / pm2 collect them). Every line logged inside `withLogContext()` carries its fields (requestId,
 * jobId, site), however deep the call. Secrets are redacted before anything is written.
 */
const context = new AsyncLocalStorage<Record<string, unknown>>();

const level = process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug');

export const logger = pino({
  level,
  base: { service: process.env.SERVICE_NAME ?? (/worker/.test(process.argv[1] ?? '') ? 'worker' : 'web') },
  timestamp: pino.stdTimeFunctions.isoTime,
  serializers: { err: pino.stdSerializers.errWithCause },
  mixin: () => ({ ...context.getStore() }),
  redact: {
    paths: [
      'password',
      '*.password',
      'passwordHash',
      '*.passwordHash',
      'currentPassword',
      'newPassword',
      'token',
      '*.token',
      'headers.cookie',
      'headers.authorization',
      'req.headers.cookie',
      'req.headers.authorization',
      'cookie',
      'authorization',
    ],
    censor: '[redacted]',
  },
});

/** Runs fn with extra fields attached to every log line emitted inside it (nested contexts merge). */
export function withLogContext<T>(fields: Record<string, unknown>, fn: () => T): T {
  return context.run({ ...context.getStore(), ...fields }, fn);
}

export type Logger = typeof logger;
