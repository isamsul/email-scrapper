import { prisma } from '@/server/db';
import { logger, withLogContext } from '@/server/logger';
import { PgListener } from '@/server/pg-listen';
import { closeBrowser, ensureBrowser } from '../engine/browser';
import { clearRunCaches } from '../engine/caches';
import { isStopping, requestStop } from '../engine/stop';
import { CHANNELS, notify } from '../queue/channels';
import { queueRepository, type ClaimedJob } from '../queue/queue.repository';
import { PageStore } from '../store/page-store';
import { sitesRepository } from '../store/sites.repository';
import { runMaintenance } from './maintenance';
import { MemoryGuard } from './memory-guard';
import { processJob } from './process-job';
import { loadSettings } from './settings';

const POLL_MS = 30_000; // fallback when a NOTIFY was missed
const HEARTBEAT_MS = 15_000;
const REAP_MS = 60_000;
const MAINTENANCE_MS = 6 * 3600_000;
const STOP_WAIT_MS = 45_000;

/**
 * The scrape worker: claims jobs from the PostgreSQL queue (woken by LISTEN/NOTIFY, with a fallback poll), runs
 * up to `parallelLists` at once, heartbeats them, aborts cancelled ones, reaps jobs of dead workers and runs
 * the page-cache maintenance. See ARCHITECTURE.md, "Worker and queue".
 */
export class ScrapeWorker {
  private readonly listener: PgListener;
  private readonly store = new PageStore();
  private readonly memory: MemoryGuard;
  private readonly running = new Map<number, { ctl: AbortController; done: Promise<void> }>();
  private readonly timers: NodeJS.Timeout[] = [];
  private parallel = 1;
  private claiming = false;
  private again = false;

  /** `onCritical` must stop this worker and restart the process: its memory is nearly used up. */
  constructor(
    private readonly workerId: string,
    onCritical: () => void,
  ) {
    this.memory = new MemoryGuard(onCritical);
    this.listener = new PgListener(`worker:${workerId}`);
  }

  async start(): Promise<void> {
    // Installs Playwright's Chromium if it is missing or not the build this Playwright expects (as the CLI does).
    await ensureBrowser().catch((err: unknown) =>
      logger.error({ err }, 'Chromium is not available; the browser phase will fail'),
    );
    await this.store.init();
    this.parallel = (await loadSettings()).parallelLists;
    await this.listener.subscribe(CHANNELS.jobs, () => this.kick());
    await this.listener.subscribe(CHANNELS.control, (p) => this.onControl(p));
    await this.listener.subscribe(CHANNELS.config, () => {
      this.reloadSettings().catch((err: unknown) =>
        logger.warn({ err }, 'could not reload the configuration'),
      );
    });
    this.listener.onReconnect(() => this.kick());
    this.every(POLL_MS, () => this.kick());
    this.every(REAP_MS, () => this.reap());
    this.every(MAINTENANCE_MS, () => runMaintenance());
    setTimeout(
      () => void runMaintenance().catch((err: unknown) => logger.error({ err }, 'maintenance failed')),
      60_000,
    ).unref();
    await this.reap();
    this.memory.start();
    logger.info(
      { workerId: this.workerId, parallelLists: this.parallel, cachedPages: this.store.pages },
      'worker started',
    );
    this.kick();
  }

  private every(ms: number, fn: () => unknown): void {
    this.timers.push(
      setInterval(() => {
        Promise.resolve(fn()).catch((err: unknown) => logger.error({ err }, 'worker timer failed'));
      }, ms),
    );
  }

  private async reloadSettings(): Promise<void> {
    this.parallel = (await loadSettings()).parallelLists;
    logger.info({ parallelLists: this.parallel }, 'configuration reloaded; running jobs keep their settings');
    this.kick();
  }

  private onControl(payload: string): void {
    try {
      const msg = JSON.parse(payload) as { cancel?: number; pause?: number };
      const id = msg.cancel ?? msg.pause;
      const job = id ? this.running.get(id) : undefined;
      if (job) {
        logger.info(
          { jobId: id },
          msg.pause ? 'job paused; stopping its sites' : 'job cancelled; stopping its sites',
        );
        job.ctl.abort();
      }
    } catch {
      /* not ours */
    }
  }

  private async reap(): Promise<void> {
    const reaped = await queueRepository.reap();
    for (const j of reaped) {
      logger.warn({ jobId: j.id, status: j.status }, 'took over a job whose worker stopped responding');
      await sitesRepository.setListStatus(j.list_id, j.status === 'FAILED' ? 'FAILED' : 'QUEUED');
    }
    if (reaped.length) this.kick();
  }

  /** Claims jobs while there is room. Calls that arrive while claiming are folded into one more pass. */
  kick(): void {
    if (this.claiming) {
      this.again = true;
      return;
    }
    this.claiming = true;
    void (async () => {
      try {
        do {
          this.again = false;
          while (!isStopping() && this.running.size < this.parallel) {
            const job = await queueRepository.claim(this.workerId);
            if (!job) break;
            if (isStopping()) {
              await queueRepository.release(job.id, this.workerId); // claimed while shutting down
              break;
            }
            this.launch(job);
          }
        } while (this.again && !isStopping());
      } catch (err) {
        logger.error({ err }, 'could not claim a job');
      } finally {
        this.claiming = false;
      }
    })();
  }

  private launch(job: ClaimedJob): void {
    const ctl = new AbortController();
    const done = withLogContext({ jobId: job.id, listId: job.listId }, () => this.run(job, ctl)).finally(
      () => {
        this.running.delete(job.id);
        if (this.running.size === 0) clearRunCaches();
        void notify(CHANNELS.events, { listId: job.listId, jobId: job.id }).catch(() => undefined);
        this.kick();
      },
    );
    // run() handles its own errors; this only keeps a failure inside its error handling from killing the process.
    done.catch((err: unknown) => logger.error({ err, jobId: job.id }, 'job run ended with an error'));
    this.running.set(job.id, { ctl, done });
  }

  private async run(job: ClaimedJob, ctl: AbortController): Promise<void> {
    const beat = setInterval(() => {
      queueRepository
        .heartbeat(job.id, this.workerId)
        .then((alive) => (alive ? undefined : ctl.abort()))
        .catch((err: unknown) => logger.warn({ err }, 'heartbeat failed'));
    }, HEARTBEAT_MS);
    try {
      await notify(CHANNELS.events, { listId: job.listId, jobId: job.id });
      const summary = await processJob({
        job,
        workerId: this.workerId,
        store: this.store,
        cancel: ctl.signal,
        memory: this.memory,
      });
      if (summary) {
        // Only the owner of the job marks the list done: a paused, cancelled or taken-over job keeps the status
        // that pause/cancel/reap wrote.
        if (await queueRepository.complete(job.id, this.workerId, summary))
          await sitesRepository.setListStatus(job.listId, 'DONE');
        logger.info({ kind: job.kind }, `job ${job.id} finished`);
      } else if (isStopping()) {
        await queueRepository.release(job.id, this.workerId);
        await sitesRepository.setListStatus(job.listId, 'QUEUED');
      }
      // Cancelled or paused: jobsRepository already set the job and the list; nothing to add here.
    } catch (err) {
      logger.error({ err }, `job ${job.id} failed`);
      try {
        const status = await queueRepository.fail(
          job.id,
          this.workerId,
          err instanceof Error ? err.message : String(err),
        );
        if (status)
          await sitesRepository.setListStatus(job.listId, status === 'FAILED' ? 'FAILED' : 'QUEUED');
      } catch (failErr) {
        logger.error(
          { err: failErr },
          `job ${job.id} could not be marked failed; the reaper will requeue it`,
        );
      }
    } finally {
      clearInterval(beat);
      ctl.abort(); // sites of a job that threw must stop, or a re-claim would crawl the list twice
    }
  }

  /** Graceful stop (SIGTERM): no new claims, running sites aborted, their jobs released to the queue. */
  async stop(): Promise<void> {
    requestStop('worker stopping');
    this.memory.stop();
    for (const t of this.timers) clearInterval(t);
    for (const { ctl } of this.running.values()) ctl.abort();
    const all = Promise.allSettled([...this.running.values()].map((r) => r.done));
    await Promise.race([all, new Promise((r) => setTimeout(r, STOP_WAIT_MS))]);
    // Jobs that did not wind down in time go back to the queue now, with their attempt refunded, instead of
    // waiting for the reaper (which would also count the restart as an attempt).
    await Promise.allSettled(
      [...this.running.keys()].map((id) => queueRepository.release(id, this.workerId)),
    );
    await this.store.flush().catch(() => undefined);
    await closeBrowser().catch(() => undefined);
    await this.listener.close();
    await prisma.$disconnect();
  }
}
