import { prisma } from '@/server/db';

/**
 * PostgreSQL LISTEN/NOTIFY channels. The tables are the source of truth; a notification is only a doorbell
 * (a missed one is caught by the worker's fallback poll), so payloads stay tiny.
 */
export const CHANNELS = {
  jobs: 'scraper_jobs', // a job was queued or re-queued: workers try to claim
  control: 'scraper_control', // {"cancel": jobId}: the worker running it aborts it
  config: 'scraper_config', // the configuration changed: workers reload it before their next job
  events: 'scraper_events', // {"listId", "jobId"}: something the UI shows changed
} as const;

export type Channel = (typeof CHANNELS)[keyof typeof CHANNELS];

export async function notify(channel: Channel, payload: Record<string, unknown> = {}): Promise<void> {
  await prisma.$executeRaw`SELECT pg_notify(${channel}, ${JSON.stringify(payload)})`;
}
