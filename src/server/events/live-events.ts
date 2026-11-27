import 'server-only';
import { CHANNELS } from '@/modules/scraper/queue/channels';
import { logger } from '@/server/logger';
import { PgListener } from '@/server/pg-listen';

type Subscriber = (payload: string) => void;

/**
 * The web process's single LISTEN connection for UI events, fanned out to every open browser stream.
 * Kept on globalThis so development hot reloads don't open more connections.
 */
class LiveEvents {
  private readonly listener = new PgListener('web:events');
  private readonly subs = new Set<Subscriber>();
  private ready: Promise<void> | null = null;

  private start(): Promise<void> {
    this.ready ??= this.listener
      .subscribe(CHANNELS.events, (p) => this.subs.forEach((s) => s(p)))
      .then(() => this.listener.onReconnect(() => this.subs.forEach((s) => s('{"reconnected":true}'))))
      .catch((err: unknown) => {
        this.ready = null;
        logger.error({ err }, 'could not LISTEN for UI events');
        throw err;
      });
    return this.ready;
  }

  async subscribe(fn: Subscriber): Promise<() => void> {
    await this.start();
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
}

const g = globalThis as unknown as { liveEvents?: LiveEvents };
export const liveEvents: LiveEvents = (g.liveEvents ??= new LiveEvents());
