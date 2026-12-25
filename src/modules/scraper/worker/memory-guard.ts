import { readFileSync } from 'node:fs';
import { logger } from '@/server/logger';
import { recycleBrowser } from '../engine/browser';

const CHECK_MS = 2_000;
const HIGH = 0.75; // of the container's limit: no new sites, and Chromium is replaced once idle
const CALM = 0.65; // back to normal below this
const CRITICAL = 0.88; // restart before the kernel kills the process
const CRITICAL_CHECKS = 2; // in a row, so a short spike doesn't count
const HOST_LOW = 64 * 1024 * 1024;
const HOST_CALM = 96 * 1024 * 1024;
const LOG_EVERY_MS = 10 * 60_000;

export interface MemoryReading {
  /** Bytes in use that the kernel can't take back (the page cache doesn't count), and the hard limit; null without one. */
  container: { used: number; limit: number } | null;
  hostAvailable: number | null;
}

const read = (file: string): string | null => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};
const field = (text: string | null, re: RegExp): number => Number(re.exec(text ?? '')?.[1] ?? 0);

function container(): MemoryReading['container'] {
  // cgroup v2, else v1. "max" or a number near 2^63 means no limit.
  const v2 = read('/sys/fs/cgroup/memory.max') !== null;
  const dir = v2 ? '/sys/fs/cgroup/' : '/sys/fs/cgroup/memory/';
  const limit = Number(read(dir + (v2 ? 'memory.max' : 'memory.limit_in_bytes')) ?? NaN);
  const current = Number(read(dir + (v2 ? 'memory.current' : 'memory.usage_in_bytes')) ?? NaN);
  if (!Number.isFinite(limit) || !Number.isFinite(current) || limit <= 0 || limit > 2 ** 50) return null;
  const stat = read(dir + 'memory.stat');
  const prefix = v2 ? '' : 'total_';
  const cache =
    field(stat, new RegExp(`^${prefix}inactive_file (\\d+)`, 'm')) +
    field(stat, new RegExp(`^${prefix}active_file (\\d+)`, 'm'));
  return { used: Math.max(0, current - cache), limit };
}

export function readMemory(): MemoryReading {
  const kb = field(read('/proc/meminfo'), /^MemAvailable:\s+(\d+) kB/m);
  return { container: container(), hostAvailable: kb ? kb * 1024 : null };
}

const mb = (n: number) => Math.round(n / 1024 / 1024);

/**
 * Keeps the worker (Node and Chromium together) inside its container's hard memory limit. The kernel answers a full
 * container with SIGKILL: no log line, no clean-up, and the crawl of every running site lost. So this watches the
 * use and acts first: when it is high, new sites wait until running ones end (one always runs) and Chromium is
 * replaced; when it is critical, `onCritical` restarts the process cleanly, with its jobs back in the queue.
 */
export class MemoryGuard {
  private timer: NodeJS.Timeout | null = null;
  private high = false;
  private criticalChecks = 0;
  private active = 0;
  private loggedAt = 0;
  /** The process is stopping because of memory: the sites running now are counted as suspects. */
  restarting = false;

  constructor(
    private readonly onCritical: () => void,
    private readonly reading: () => MemoryReading = readMemory,
  ) {}

  start(): void {
    this.timer = setInterval(() => this.check(), CHECK_MS);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private check(): void {
    if (this.restarting) return;
    const { container: c, hostAvailable: host } = this.reading();
    const share = c ? c.used / c.limit : 0;
    const facts = {
      ...(c ? { usedMb: mb(c.used), limitMb: mb(c.limit) } : {}),
      ...(host === null ? {} : { hostAvailableMb: mb(host) }),
      nodeMb: mb(process.memoryUsage.rss()),
      sites: this.active,
    };
    this.criticalChecks = share >= CRITICAL ? this.criticalChecks + 1 : 0;
    // Only while sites run: they are what a restart can put off. Building a list's output would just start over.
    if (this.criticalChecks >= CRITICAL_CHECKS && this.active > 0) {
      this.restarting = true;
      logger.warn(facts, 'memory is nearly used up; restarting the worker, its jobs continue after it');
      this.onCritical();
      return;
    }
    const wasHigh = this.high;
    if (share >= HIGH || (host !== null && host < HOST_LOW)) this.high = true;
    else if (share < CALM && (host === null || host > HOST_CALM)) this.high = false;
    if (this.high) recycleBrowser();
    if (this.high && !wasHigh)
      logger.warn(facts, 'memory is high; no new sites start until running ones end');
    else if (!this.high && wasHigh) logger.info(facts, 'memory is back to normal');
    else if (this.active && Date.now() - this.loggedAt > LOG_EVERY_MS) logger.info(facts, 'memory use');
    else return;
    this.loggedAt = Date.now();
  }

  /** Waits for room to crawl one more site. False when `stopped` turned true meanwhile; else call leave() afterwards. */
  async enter(stopped: () => boolean): Promise<boolean> {
    while (this.high && this.active > 0) {
      if (stopped()) return false;
      await new Promise((r) => setTimeout(r, 1_000));
    }
    if (stopped()) return false;
    this.active++;
    return true;
  }

  leave(): void {
    this.active--;
  }
}
