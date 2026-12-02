import { CACHE_VERSION, resumeSite, scrapeSite, type CrawlOptions, type ResumeParts, type SiteResult } from './crawler';
import { log } from './logger';
import { stopSignal } from './stop';
import { baseHost } from './urls';

const HARD_TIMEOUT_EXTRA_MS = 4 * 60_000; // hard safety net on top of scrapeSite's soft budget, which keeps partial results
const STOP_GRACE_MS = 30_000;

/**
 * Scrapes one site under a hard time limit, or continues it from `from` (resumeSite). At the limit the scrape
 * is aborted and has STOP_GRACE_MS to return what it found. A scrape that won't stop falls back to what it had
 * before its browser phase, else to an empty result (or the earlier one when resuming); so does a crash.
 * `cancel` (a job being cancelled) and the process-wide stop (SIGTERM) abort it at once.
 * Never rejects, so one broken site never stops the job. (Ported from the CLI's run.ts.)
 */
export function runSite(site: string, opts: CrawlOptions, from?: { prev: SiteResult; parts: ResumeParts }, cancel?: AbortSignal): Promise<SiteResult> {
  const limitMs = opts.budgetMs + HARD_TIMEOUT_EXTRA_MS;
  const empty = (error: string): SiteResult => from?.prev ?? {
    v: CACHE_VERSION, site, finalUrl: site, business: baseHost(new URL(site).hostname), emails: [], pages: 0, usedBrowser: false, error,
  };
  let partial: SiteResult | undefined;
  const onPartial = (r: SiteResult) => { partial = r; };
  return new Promise((resolve) => {
    const ctl = new AbortController();
    const signals = [stopSignal(), ...(cancel ? [cancel] : [])];
    const onStop = () => ctl.abort('stopped');
    for (const s of signals) {
      if (s.aborted) ctl.abort('stopped');
      else s.addEventListener('abort', onStop, { once: true });
    }
    let settled = false;
    let grace: NodeJS.Timeout | undefined;
    const finish = (r: SiteResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(hard);
      clearTimeout(grace);
      for (const s of signals) s.removeEventListener('abort', onStop);
      resolve(r);
    };
    const hard = setTimeout(() => {
      log.warn({ timeoutMs: limitMs }, `stopped after the ${Math.round(limitMs / 60_000)}-minute hard limit; keeping what it found`);
      ctl.abort('hard-limit');
      grace = setTimeout(() => {
        log.warn({ graceMs: STOP_GRACE_MS }, `did not stop within ${STOP_GRACE_MS / 1000} s after the hard limit`);
        finish(partial ? { ...partial, error: partial.error ?? 'timeout' } : empty('timeout'));
      }, STOP_GRACE_MS);
    }, limitMs);
    const run = from ? resumeSite(from.prev, from.parts, opts, ctl.signal, onPartial) : scrapeSite(site, opts, ctl.signal, onPartial);
    run.then(finish, (err) => {
      log.error({ err }, `scraper bug while crawling this site (${from ? 'earlier result kept' : 'recorded as internal-error'})`);
      finish(empty('internal-error'));
    });
  });
}

export function fmtDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}
