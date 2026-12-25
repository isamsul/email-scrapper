import { budgetRetry } from './cache';
import type { SiteResult } from './crawler';
import type { Assigned } from './output';
import { fmtDuration } from './run-site';
import { baseHost } from './urls';

const REASON_CODES = new Set(['unreachable', 'robots-disallowed', 'robots-unavailable', 'timeout', 'browser-error', 'internal-error', 'worker-crashed']);

/** Failure reason for the summary's counts: older rows can hold raw exception text. */
export const reasonCode = (error: string): string => (REASON_CODES.has(error) ? error : 'other');

export interface SummaryCounts {
  sites: number;
  withEmails: number;
  noEmails: number;
  failed: number;
  missing: number;
  uniqueEmails: number;
  pagesFetched: number;
  pagesReused: number;
  browserSites: number;
  partial: number;
  rateLimitedSites: number;
  outOfTimeSites: number;
  cappedSites: number;
}

export interface ListSummary {
  text: string;
  counts: SummaryCounts;
  reasons: Record<string, number>;
  kinds: Assigned['kinds'];
  mxDropped?: number;
}

const host = (r: SiteResult) => baseHost(new URL(r.site).hostname);
const top5 = (rs: SiteResult[], n: (r: SiteResult) => number) =>
  [...rs].sort((a, b) => n(b) - n(a)).slice(0, 5).map((r) => `${host(r)} (${n(r) || 'browser'})`).join(', ');

/** The summary of one list (ported from the CLI's run.ts `summarize`), recorded on the job and the list. */
export function summarize(label: string, sites: string[], done: Map<string, SiteResult>, out: Assigned, mode: string, startedAt: number, mxDropped?: string[]): ListSummary {
  const results = sites.map((s) => done.get(s)).filter((r): r is SiteResult => !!r);
  const withEmails = results.filter((r) => r.emails.length > 0);
  const noEmails = results.filter((r) => !r.emails.length && !r.error);
  const failed = results.filter((r) => !r.emails.length && r.error);
  const reasons = new Map<string, number>();
  for (const r of failed) reasons.set(reasonCode(r.error!), (reasons.get(reasonCode(r.error!)) ?? 0) + 1);
  const partial = results.filter((r) => r.emails.length && r.error);
  const limited = results.filter((r) => r.rateLimited);
  const outOfTime = results.filter(budgetRetry);
  const capped = results.filter((r) => r.capQueued || r.resume?.capped);
  const reused = results.reduce((n, r) => n + (r.reused ?? 0), 0);
  const fetched = results.reduce((n, r) => n + r.pages, 0) - reused;
  const k = out.kinds;
  const lines = [
    `${label}  (${mode}, took ${fmtDuration(Date.now() - startedAt)})`,
    `  Websites : ${sites.length} total | ${withEmails.length} with emails | ${noEmails.length} no emails found | ${failed.length} failed`,
    `  Emails   : ${out.rows.length} unique (${k.person} person name, ${k.department} department page title, ${k.mailbox} business + mailbox, ${k.input} input name, ${k.business} business name, ${k.domain} email domain)`,
    `  Crawl    : ${fetched} pages fetched${reused ? ` + ${reused} reused` : ''} | headless browser used on ${results.filter((r) => r.usedBrowser).length} sites`,
  ];
  if (mxDropped) lines.push(`  MX check : ${mxDropped.length ? `${mxDropped.length} email(s) dropped, their domain can't receive mail` : "every email's domain can receive mail"}`);
  if (sites.length > results.length) lines.push(`  Missing  : ${sites.length - results.length} site(s) not scraped yet`);
  if (reasons.size) lines.push(`  Failures : ${[...reasons].map(([r, n]) => `${r}=${n}`).join(', ')}`);
  if (partial.length) lines.push(`  Partial  : ${partial.length} site(s) hit an error/time limit but kept what was found`);
  if (limited.length) lines.push(`  Limited  : ${limited.length} site(s) rate-limited (HTTP 429/503): ${top5(limited, (r) => r.rateLimited ?? 0)}; use "Retry rate-limited"`);
  if (outOfTime.length) lines.push(`  Out of time: ${outOfTime.length} site(s): ${top5(outOfTime, (r) => r.budgetQueued ?? r.resume?.queued.length ?? 0)}; use "Continue out-of-time"`);
  if (capped.length) lines.push(`  Capped   : ${capped.length} site(s) reached the page cap: ${top5(capped, (r) => r.capQueued ?? r.resume?.queued.length ?? 0)}; raise the cap, then "Continue capped"`);
  if (withEmails.length) lines.push(`  Top sites: ${top5(withEmails, (r) => r.emails.length)}`);
  const counts: SummaryCounts = {
    sites: sites.length, withEmails: withEmails.length, noEmails: noEmails.length, failed: failed.length, missing: sites.length - results.length,
    uniqueEmails: out.rows.length, pagesFetched: fetched, pagesReused: reused, browserSites: results.filter((r) => r.usedBrowser).length,
    partial: partial.length, rateLimitedSites: limited.length, outOfTimeSites: outOfTime.length, cappedSites: capped.length,
  };
  return { text: lines.join('\n') + '\n', counts, reasons: Object.fromEntries(reasons), kinds: k, mxDropped: mxDropped?.length };
}
