import type { Instrumentation } from 'next';

/** Server start-up hook. Error tracking (Sentry, OpenTelemetry) plugs in here; for now errors go to the log. */
export function register(): void {
  process.env.SERVICE_NAME ??= 'web';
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
