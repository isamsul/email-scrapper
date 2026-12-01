/**
 * One-time import of the command-line scraper's results into PostgreSQL. The SQLite file is opened READ-ONLY
 * and never changed. For every list, the newest generation of its site results (with their emails and saved
 * crawl state) becomes list_sites rows; the output rows are then rebuilt with the current naming rules. The page
 * cache is not imported (it refills as sites are crawled).
 *
 *   npm run db:import-sqlite -- --file=legacy-cli/results/db/scraper.db [--websites=legacy-cli/websites] [--write]
 *
 * Without --write it only reports what it would import. Idempotent: sites already in a list are skipped.
 * With --websites, a list's input CSV gives the site order and input names (sites never scraped become PENDING).
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import Database from 'better-sqlite3';
import { slugify } from '../src/modules/categories/categories.schema';
import type { FoundOnPage, ResumeState, SiteResult } from '../src/modules/scraper/engine/crawler';
import { readSites, siteKey } from '../src/modules/scraper/engine/input';
import { loadDomainBusiness } from '../src/modules/scraper/engine/output';
import { siteColumns } from '../src/modules/scraper/store/codec';
import { sitesRepository } from '../src/modules/scraper/store/sites.repository';
import { buildOutput } from '../src/modules/scraper/worker/build-output';
import { prisma, type Prisma } from '../src/server/db';

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const FILE = path.resolve(arg('file') ?? 'legacy-cli/results/db/scraper.db');
const WEBSITES = arg('websites') ? path.resolve(arg('websites')!) : null;
const WRITE = process.argv.includes('--write');

interface OldList {
  id: number;
  name: string;
  category: string;
  generation: number;
}
interface OldSite {
  id: number;
  site: string;
  final_url: string;
  business: string;
  pages: number;
  reused: number | null;
  used_browser: number;
  rate_limited: number | null;
  budget_queued: number | null;
  cap_queued: number | null;
  error: string | null;
  error_detail: string | null;
  schema_version: number | null;
  resume: Buffer | null;
  written_at: number;
}
interface OldEmail {
  site_result_id: number;
  email: string;
  name: string | null;
  link: string;
  page_title: string | null;
  source: string | null;
  name_from: string | null;
}

const sqlite = new Database(FILE, { readonly: true, fileMustExist: true });

function oldLists(): OldList[] {
  return sqlite
    .prepare(
      `SELECT l.id, l.name, c.name AS category, MAX(s.generation) AS generation
       FROM lists l JOIN categories c ON c.id = l.category_id JOIN site_results s ON s.list_id = l.id
       GROUP BY l.id ORDER BY c.name, l.name`,
    )
    .all() as OldList[];
}

function oldResults(list: OldList): SiteResult[] {
  const sites = sqlite
    .prepare('SELECT * FROM site_results WHERE list_id = ? AND generation = ? ORDER BY id')
    .all(list.id, list.generation) as OldSite[];
  const emails = sqlite
    .prepare(
      `SELECT e.* FROM site_emails e JOIN site_results s ON s.id = e.site_result_id
       WHERE s.list_id = ? AND s.generation = ? ORDER BY e.site_result_id, e.position`,
    )
    .all(list.id, list.generation) as OldEmail[];
  const bySite = new Map<number, FoundOnPage[]>();
  for (const e of emails) {
    const found: FoundOnPage = { email: e.email, name: e.name, link: e.link };
    if (e.page_title) found.pageTitle = e.page_title;
    if (e.source) found.source = e.source as FoundOnPage['source'];
    if (e.name_from) found.nameFrom = e.name_from as FoundOnPage['nameFrom'];
    const list = bySite.get(e.site_result_id) ?? [];
    list.push(found);
    bySite.set(e.site_result_id, list);
  }
  return sites.map((s) => {
    const r: SiteResult = {
      site: s.site,
      finalUrl: s.final_url,
      business: s.business,
      emails: bySite.get(s.id) ?? [],
      pages: s.pages,
      usedBrowser: !!s.used_browser,
    };
    if (s.schema_version !== null) r.v = s.schema_version;
    if (s.reused !== null) r.reused = s.reused;
    if (s.rate_limited !== null) r.rateLimited = s.rate_limited;
    if (s.budget_queued !== null) r.budgetQueued = s.budget_queued;
    if (s.cap_queued !== null) r.capQueued = s.cap_queued;
    if (s.error !== null) r.error = s.error;
    if (s.error_detail !== null) r.errorDetail = s.error_detail;
    if (s.resume?.length)
      r.resume = JSON.parse(zlib.zstdDecompressSync(s.resume).toString('utf8')) as ResumeState;
    (r as SiteResult & { writtenAt: number }).writtenAt = s.written_at;
    return r;
  });
}

/** The input file's order and names, when the CLI's websites/ folder is given and has the list. */
function inputOf(list: OldList): { sites: string[]; names: Map<string, string> } | null {
  if (!WEBSITES) return null;
  const file = path.join(WEBSITES, list.category, `${list.name}.csv`);
  if (!fs.existsSync(file)) return null;
  const input = readSites(fs.readFileSync(file), file);
  return { sites: input.sites, names: input.names };
}

async function importList(
  list: OldList,
  adminId: string,
): Promise<{ sites: number; emails: number; added: number; listId?: number }> {
  const results = oldResults(list);
  const byKey = new Map(results.map((r) => [siteKey(r.site), r]));
  const input = inputOf(list);
  const inputKeys = new Set(input?.sites.map(siteKey));
  const order = input
    ? [...input.sites, ...results.map((r) => r.site).filter((s) => !inputKeys.has(siteKey(s)))]
    : results.map((r) => r.site);
  const emails = results.reduce((n, r) => n + r.emails.length, 0);
  if (!WRITE) return { sites: order.length, emails, added: 0 };

  const category = await prisma.category.upsert({
    where: { name: list.category },
    create: { name: list.category, slug: slugify(list.category) },
    update: {},
    select: { id: true },
  });
  const dbList = await prisma.list.upsert({
    where: { categoryId_name: { categoryId: category.id, name: list.name } },
    create: { categoryId: category.id, name: list.name, sourceFile: `${list.name}.csv`, createdBy: adminId },
    update: {},
    select: { id: true },
  });
  const seen = new Set<string>();
  const rows: Prisma.ListSiteCreateManyInput[] = [];
  order.forEach((url, position): void => {
    const key = siteKey(url);
    if (seen.has(key)) return;
    seen.add(key);
    const r = byKey.get(key);
    const base = {
      listId: dbList.id,
      position,
      url: r?.site ?? url,
      siteKey: key,
      inputName: input?.names.get(url) ?? null,
    };
    if (!r) {
      rows.push({ ...base, state: 'PENDING' });
      return;
    }
    const c = siteColumns(r);
    const writtenAt = (r as SiteResult & { writtenAt?: number }).writtenAt;
    rows.push({
      ...base,
      ...c,
      emails: c.emails as Prisma.InputJsonValue,
      state: r.error && !r.emails.length ? 'FAILED' : 'DONE',
      scrapedAt: writtenAt ? new Date(writtenAt) : new Date(),
    });
  });
  let added = 0;
  for (let i = 0; i < rows.length; i += 1000)
    added += (await prisma.listSite.createMany({ data: rows.slice(i, i + 1000), skipDuplicates: true }))
      .count;
  const count = await prisma.listSite.count({ where: { listId: dbList.id } });
  await prisma.list.update({ where: { id: dbList.id }, data: { siteCount: count, status: 'DONE' } });
  return { sites: order.length, emails, added, listId: dbList.id };
}

async function main(): Promise<void> {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  if (WRITE && !admin)
    throw new Error('Run the seed first (npm run db:seed): the import credits the lists to the admin user.');
  const lists = oldLists();
  console.log(
    `${FILE}: ${lists.length} lists with results${WRITE ? '' : ' (dry run, add --write to import)'}`,
  );
  const imported: number[] = [];
  let totals = { sites: 0, emails: 0, added: 0 };
  for (const l of lists) {
    const r = await importList(l, admin?.id ?? '');
    totals = {
      sites: totals.sites + r.sites,
      emails: totals.emails + r.emails,
      added: totals.added + r.added,
    };
    if (r.listId) imported.push(r.listId);
    console.log(
      `  ${l.category}/${l.name}: ${r.sites} sites, ${r.emails} emails${WRITE ? `, ${r.added} new rows` : ''}`,
    );
  }
  console.log(
    `total: ${totals.sites} sites, ${totals.emails} stored emails${WRITE ? `, ${totals.added} rows written` : ''}`,
  );
  if (!WRITE) return;
  await loadDomainBusiness(() => sitesRepository.businessNames(), true);
  for (const id of imported)
    await buildOutput(id, false, 'imported from the command-line scraper', Date.now(), false);
  console.log(`output rows rebuilt for ${imported.length} lists`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    sqlite.close();
    void prisma.$disconnect();
  });
