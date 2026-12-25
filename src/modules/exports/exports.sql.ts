import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import { GENERIC_CCTLDS } from '@/modules/scraper/engine/filter';
import type { ExportFilter } from './exports.schema';

/**
 * The emails with their domain (`dm.d`) worked out the way the scraper's `domainOf` does it: after the last `@`,
 * trimmed, lower-case, one trailing dot removed.
 */
export const EMAILS_FROM = Prisma.sql`list_emails e CROSS JOIN LATERAL (
  SELECT regexp_replace(lower(btrim(substring(e.email from '[^@]*$'))), '\\.$', '') AS d
) dm`;

const TLD = Prisma.sql`substring(dm.d from '[^.]*$')`;
const GENERIC = Prisma.sql`NOT (${TLD} ~ '^[a-z]{2}$' AND ${TLD} <> ALL(${[...GENERIC_CCTLDS]}::text[]))`;

/** `au` matches `x.com.au` and `au` itself, never `x.nau` (the suffixes are letters, digits, dots and dashes). */
const endsWith = (suffix: string) => Prisma.sql`(dm.d = ${suffix} OR dm.d LIKE ${`%.${suffix}`})`;

const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

/**
 * The search and the domain-ending rules as SQL, equal to the scraper's `keepEmail`: an email stays when no
 * exclude ending matches, and (without include endings and generic) always, otherwise when an include ending
 * matches or, with generic, its ending is not a country's. `exported` asks whether the address was ever in a download.
 */
export function filterConditions(
  f: Pick<ExportFilter, 'q' | 'include' | 'exclude' | 'generic' | 'exported'>,
): Prisma.Sql[] {
  const out: Prisma.Sql[] = [];
  if (f.q) {
    const p = likePattern(f.q);
    out.push(Prisma.sql`(e.email ILIKE ${p} OR e.name ILIKE ${p} OR e.website ILIKE ${p})`);
  }
  if (f.exclude.length) out.push(Prisma.sql`NOT (${Prisma.join(f.exclude.map(endsWith), ' OR ')})`);
  const keep = [...f.include.map(endsWith), ...(f.generic ? [GENERIC] : [])];
  if (keep.length) out.push(Prisma.sql`(${Prisma.join(keep, ' OR ')})`);
  if (f.exported) {
    const known = Prisma.sql`EXISTS (SELECT 1 FROM exported_emails x WHERE x.email = e.email)`;
    out.push(f.exported === 'yes' ? known : Prisma.sql`NOT ${known}`);
  }
  return out;
}

export const where = (conds: Prisma.Sql[]): Prisma.Sql =>
  conds.length ? Prisma.sql`WHERE ${Prisma.join(conds, ' AND ')}` : Prisma.empty;
