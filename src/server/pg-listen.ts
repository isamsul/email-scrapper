import { Client } from 'pg';
import { env } from './env';
import { logger } from './logger';

type Handler = (payload: string) => void;

/**
 * One dedicated PostgreSQL connection per process for LISTEN, shared by every subscriber (the worker's queue
 * loop, the SSE route's browser streams). Reconnects with backoff and re-LISTENs; `onReconnect` lets callers
 * catch up on anything sent while disconnected (NOTIFY is not durable).
 */
export class PgListener {
  private client: Client | null = null;
  private readonly handlers = new Map<string, Set<Handler>>();
  private readonly reconnectHandlers = new Set<() => void>();
  private connecting: Promise<void> | null = null;
  private closed = false;
  private retryMs = 1000;

  constructor(private readonly appName: string) {}

  async subscribe(channel: string, handler: Handler): Promise<() => void> {
    let set = this.handlers.get(channel);
    const isNew = !set;
    if (!set) this.handlers.set(channel, (set = new Set()));
    set.add(handler);
    await this.connect();
    if (isNew) await this.client?.query(`LISTEN ${quoteIdent(channel)}`);
    return () => {
      set.delete(handler);
    };
  }

  onReconnect(fn: () => void): void {
    this.reconnectHandlers.add(fn);
  }

  get connected(): boolean {
    return this.client !== null;
  }

  private connect(): Promise<void> {
    if (this.client || this.closed) return Promise.resolve();
    this.connecting ??= this.open().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
  }

  private async open(): Promise<void> {
    const client = new Client({
      connectionString: env().DATABASE_URL,
      application_name: this.appName,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    });
    client.on('notification', (msg) => {
      for (const h of this.handlers.get(msg.channel) ?? []) h(msg.payload ?? '');
    });
    client.on('error', (err) => {
      logger.warn({ err }, 'LISTEN connection lost; reconnecting');
      this.drop(client);
    });
    client.on('end', () => this.drop(client));
    await client.connect();
    for (const channel of this.handlers.keys()) await client.query(`LISTEN ${quoteIdent(channel)}`);
    this.client = client;
    this.retryMs = 1000;
  }

  private drop(client: Client): void {
    if (this.client !== client) return;
    this.client = null;
    client.removeAllListeners();
    client.on('error', () => undefined); // a late error on the dropped socket must not crash the process
    void client.end().catch(() => undefined);
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.closed) return;
    const wait = this.retryMs;
    this.retryMs = Math.min(this.retryMs * 2, 30_000);
    setTimeout(() => {
      this.connect()
        .then(() => this.reconnectHandlers.forEach((fn) => fn()))
        .catch((err: unknown) => {
          logger.warn({ err, retryMs: this.retryMs }, 'LISTEN reconnect failed');
          this.scheduleReconnect();
        });
    }, wait).unref();
  }

  async close(): Promise<void> {
    this.closed = true;
    const c = this.client;
    this.client = null;
    await c?.end().catch(() => undefined);
  }
}

const quoteIdent = (s: string) => `"${s.replace(/"/g, '""')}"`;
