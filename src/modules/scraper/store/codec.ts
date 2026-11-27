import zlib from 'node:zlib';
import { CACHE_VERSION, type FoundOnPage, type ResumeState, type SiteResult } from '../engine/crawler';

/** zstd (Node's built-in zlib, level 3) over JSON, for values that are only ever read back whole. */
const LEVEL = { params: { [zlib.constants.ZSTD_c_compressionLevel]: 3 } };

export function packJson(value: unknown): Uint8Array<ArrayBuffer> {
  return new Uint8Array(zlib.zstdCompressSync(Buffer.from(JSON.stringify(value)), LEVEL));
}

export function unpackJson<T>(blob: Uint8Array | null | undefined): T | undefined {
  if (!blob || !blob.length) return undefined;
  return JSON.parse(zlib.zstdDecompressSync(blob).toString('utf8')) as T;
}

/** A stored email: [email, name, link, pageTitle, source, nameFrom], trailing nulls dropped. */
export type EmailTuple = [
  string,
  string | null,
  string,
  (string | null)?,
  (string | null)?,
  (string | null)?,
];

export function packEmails(emails: FoundOnPage[]): EmailTuple[] {
  return emails.map((e) => {
    const t: EmailTuple = [
      e.email,
      e.name ?? null,
      e.link,
      e.pageTitle ?? null,
      e.source ?? null,
      e.nameFrom ?? null,
    ];
    while (t.length > 3 && t[t.length - 1] === null) t.pop();
    return t;
  });
}

export function unpackEmails(raw: unknown): FoundOnPage[] {
  if (!Array.isArray(raw)) return [];
  return (raw as EmailTuple[]).map(([email, name, link, pageTitle, source, nameFrom]) => ({
    email,
    name: name ?? null,
    link,
    ...(pageTitle ? { pageTitle } : {}),
    ...(source ? { source: source as FoundOnPage['source'] } : {}),
    ...(nameFrom ? { nameFrom: nameFrom as FoundOnPage['nameFrom'] } : {}),
  }));
}

/** The list_sites columns that hold a SiteResult. */
export interface SiteColumns {
  finalUrl: string;
  business: string;
  pages: number;
  reused: number | null;
  usedBrowser: boolean;
  rateLimited: number | null;
  budgetQueued: number | null;
  capQueued: number | null;
  error: string | null;
  errorDetail: string | null;
  emailCount: number;
  emails: EmailTuple[];
  resume: Uint8Array<ArrayBuffer> | null;
}

export function siteColumns(r: SiteResult): SiteColumns {
  return {
    finalUrl: r.finalUrl,
    business: r.business,
    pages: r.pages,
    reused: r.reused ?? null,
    usedBrowser: r.usedBrowser,
    rateLimited: r.rateLimited ?? null,
    budgetQueued: r.budgetQueued ?? null,
    capQueued: r.capQueued ?? null,
    error: r.error ?? null,
    errorDetail: r.errorDetail ?? null,
    emailCount: r.emails.length,
    emails: packEmails(r.emails),
    resume: r.resume ? packJson(r.resume) : null,
  };
}

export interface StoredSiteRow {
  url: string;
  finalUrl: string | null;
  business: string | null;
  pages: number;
  reused: number | null;
  usedBrowser: boolean;
  rateLimited: number | null;
  budgetQueued: number | null;
  capQueued: number | null;
  error: string | null;
  errorDetail: string | null;
  emails: unknown;
  resume: Uint8Array | null;
}

/** The SiteResult a stored row was made from (absent optional fields stay absent, as the engine expects). */
export function toSiteResult(row: StoredSiteRow): SiteResult {
  const r: SiteResult = {
    v: row.resume || !row.rateLimited ? CACHE_VERSION : 2, // a pre-v3 row only counted its rate-limited pages
    site: row.url,
    finalUrl: row.finalUrl ?? row.url,
    business: row.business ?? '',
    emails: unpackEmails(row.emails),
    pages: row.pages,
    usedBrowser: row.usedBrowser,
  };
  if (row.reused !== null) r.reused = row.reused;
  if (row.rateLimited !== null) r.rateLimited = row.rateLimited;
  if (row.budgetQueued !== null) r.budgetQueued = row.budgetQueued;
  if (row.capQueued !== null) r.capQueued = row.capQueued;
  if (row.error !== null) r.error = row.error;
  if (row.errorDetail !== null) r.errorDetail = row.errorDetail;
  const resume = unpackJson<ResumeState>(row.resume);
  if (resume) r.resume = resume;
  return r;
}
