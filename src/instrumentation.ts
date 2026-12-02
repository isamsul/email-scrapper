import type { Instrumentation } from 'next';

/** Server start-up hook. Error tracking (Sentry, OpenTelemetry) plugs in here; for now errors go to the log. */
export async function register(): Promise<void> {
  process.env.SERVICE_NAME ??= 'web';
  // Fail at start-up, not on the first request, when the environment is wrong (missing or example AUTH_SECRET,
  // bad DATABASE_URL): the container then never turns healthy. `next build` runs without secrets, so it is skipped.
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NEXT_PHASE !== 'phase-production-build') {
    const { env, authSecret } = await import('@/server/env');
    if (env().NODE_ENV === 'production') authSecret();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { logger } = await import('@/server/logger');
  logger.error(
    {
      err,
      path: request.path,
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
      requestId: request.headers['x-request-id'],
    },
    'unhandled error while rendering',
  );
};
