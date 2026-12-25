/**
 * The scrape worker process (one per container / pm2 app). Run with the `react-server` condition so the
 * shared server modules load outside Next.js: `npm run dev:worker`, `npm run start:worker`.
 */
import 'dotenv/config';
import os from 'node:os';
import { ScrapeWorker } from '@/modules/scraper/worker/worker';
import { logger } from '@/server/logger';

process.env.SERVICE_NAME ??= 'worker';
const workerId = process.env.WORKER_ID || `${os.hostname()}-${process.pid}`;
const worker = new ScrapeWorker(workerId, () => shutdown(0));

/** undici can throw this from a socket 'end' handler when a server closes mid-response; only that page fails. */
const isUndiciParserAssertion = (err: unknown): boolean => {
  const e = err as { code?: string; stack?: string } | null;
  return e?.code === 'ERR_ASSERTION' && /undici[\\/]lib[\\/]dispatcher/.test(e.stack ?? '');
};

process.on('uncaughtException', (err, origin) => {
  if (isUndiciParserAssertion(err)) {
    logger.debug({ err, origin }, 'a server closed the connection mid-response; that page was skipped');
    return;
  }
  logger.fatal({ err, origin }, 'uncaught exception, exiting');
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'unhandled promise rejection, exiting');
  process.exit(1);
});

let stopping = false; // a clean stop is under way (a signal, or the memory guard)
let signalled = false;

/** Clean stop: running jobs go back to the queue. Docker and pm2 start the process again (whatever the exit code). */
function shutdown(forcedCode: number): void {
  stopping = true;
  const force = setTimeout(() => process.exit(forcedCode), 55_000);
  worker
    .stop()
    .catch((err: unknown) => logger.error({ err }, 'clean shutdown failed'))
    .finally(() => {
      clearTimeout(force);
      process.exit(0);
    });
}

for (const [signal, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
] as const) {
  process.on(signal, () => {
    if (signalled) process.exit(code); // the second signal does not wait
    signalled = true;
    if (stopping) return;
    logger.warn({ signal }, 'stopping: running jobs go back to the queue and resume later');
    shutdown(code);
  });
}

worker.start().catch((err: unknown) => {
  logger.fatal({ err }, 'worker could not start');
  process.exit(1);
});
