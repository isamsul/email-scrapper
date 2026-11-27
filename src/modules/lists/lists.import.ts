import 'server-only';
import { categoriesService } from '@/modules/categories';
import { jobsService } from '@/modules/jobs';
import { readSites, siteKey } from '@/modules/scraper/engine/input';
import { compareInputs } from '@/modules/scraper/engine/order';
import type { SessionUser } from '@/modules/users/users.types';
import { AppError } from '@/server/errors';
import { logger } from '@/server/logger';
import { listsRepository } from './lists.repository';
import { MAX_FILE_BYTES, MAX_FILES, MAX_SITES_PER_FILE, type ImportOptions } from './lists.schema';
import type { ImportFileReport } from './lists.types';

/** `dealers/au.cars.csv` -> `au.cars`: the list name is the file name without folders and extension. */
const listNameOf = (file: string) =>
  file
    .split(/[\\/]/)
    .pop()!
    .replace(/\.csv$/i, '')
    .trim()
    .slice(0, 120);

function checkFiles(files: File[]): void {
  if (!files.length) throw AppError.validation({ files: ['Choose at least one CSV file.'] });
  if (files.length > MAX_FILES)
    throw AppError.validation({ files: [`Upload at most ${MAX_FILES} files at once.`] });
  for (const f of files) {
    if (!/\.csv$/i.test(f.name)) throw AppError.validation({ files: [`${f.name} is not a .csv file.`] });
    if (f.size > MAX_FILE_BYTES)
      throw AppError.tooLarge(`${f.name} is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB.`);
  }
}

async function importFile(
  file: File,
  categoryId: number,
  opts: ImportOptions,
  actor: SessionUser,
  ip: string,
): Promise<ImportFileReport> {
  const report: ImportFileReport = { file: file.name, sites: 0, added: 0, invalid: 0, duplicates: 0 };
  try {
    const input = readSites(new Uint8Array(await file.arrayBuffer()), file.name);
    Object.assign(report, {
      sites: input.sites.length,
      invalid: input.invalid,
      duplicates: input.duplicates,
    });
    if (!input.sites.length)
      return { ...report, error: `No websites found (looked in column ${input.column + 1}).` };
    if (input.sites.length > MAX_SITES_PER_FILE)
      return { ...report, error: `More than ${MAX_SITES_PER_FILE} websites; split the file.` };
    const name = listNameOf(file.name);
    const sites = input.sites.map((url) => ({
      url,
      siteKey: siteKey(url),
      inputName: input.names.get(url) ?? null,
    }));
    const res = await listsRepository.upsertWithSites({
      categoryId,
      name,
      sourceFile: file.name,
      createdBy: actor.id,
      sites,
    });
    Object.assign(report, { list: name, listId: res.listId, added: res.added });
    if (opts.start !== 'manual' && res.added > 0) {
      const job = await jobsService.enqueue(
        {
          listId: res.listId,
          kind: res.existed ? 'NEW_ONLY' : 'SCRAPE',
          priority: opts.priority,
          runAt: opts.start === 'later' ? opts.runAt : undefined,
          rescrape: false,
        },
        actor,
        ip,
      );
      report.jobId = job.id;
    }
    return report;
  } catch (err) {
    if (err instanceof AppError) return { ...report, error: err.message };
    logger.error({ err, file: file.name }, 'import failed');
    return {
      ...report,
      error:
        err instanceof Error && /not a readable CSV/.test(err.message)
          ? err.message
          : 'The file could not be imported.',
    };
  }
}

/**
 * Imports uploaded CSV lists: each file becomes a list in the chosen category (or adds its new sites to the
 * list of that name), and a scrape job is queued per file in alphabetical order, as the CLI runs them.
 */
export async function importLists(
  files: File[],
  opts: ImportOptions,
  actor: SessionUser,
  ip: string,
): Promise<ImportFileReport[]> {
  checkFiles(files);
  const category = opts.newCategory
    ? await categoriesService.ensure(opts.newCategory)
    : await categoriesService.require(opts.categoryId!);
  const ordered = [...files].sort((a, b) => compareInputs(a.name, b.name));
  const reports: ImportFileReport[] = [];
  for (const f of ordered) reports.push(await importFile(f, category.id, opts, actor, ip));
  return reports;
}
