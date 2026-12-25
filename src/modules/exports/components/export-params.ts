import { DEFAULT_COLUMNS } from '../exports.columns';
import type { ExportParams } from '../exports.schema';
import { exportFileName, type ExportFormat } from '../exports.filename';
import type { ListOptionDto } from '../exports.types';

/** The export options as the URL spells them: what the table shows, what the dialog edits, what the download sends. */
export const FILTER_KEYS = [
  'q',
  'lists',
  'categoryId',
  'unique',
  'generic',
  'include',
  'exclude',
  'exported',
  'uploadedFrom',
  'uploadedTo',
  'tz',
] as const;

export const EXPORT_STATUS_OPTIONS = [
  { value: '', label: 'Any export status' },
  { value: 'no', label: 'Not exported yet' },
  { value: 'yes', label: 'Already exported' },
];

export const COLUMN_LABELS = {
  name: 'Name',
  email: 'Email',
  website: 'Website',
  link: 'Found on (link)',
  list: 'List',
  category: 'Category',
} as const;

export const splitCsv = (v?: string): string[] =>
  v
    ? v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

/** `.AU, nz` → `au`, `nz` (the way the server reads domain endings). */
export const suffixList = (v?: string): string[] =>
  splitCsv(v).map((s) => s.toLowerCase().replace(/^\./, ''));

/** The options of a page's URL (anything else in it is the table's own: page, sort, size). */
export function pickFilter(params: Record<string, string>): ExportParams {
  return { ...Object.fromEntries(FILTER_KEYS.filter((k) => params[k]).map((k) => [k, params[k]])) };
}

/** Only what is set, as a plain record (empty values stay out of the URL). */
export const toQuery = (p: ExportParams): Record<string, string> =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v)) as Record<string, string>;

export const columnsOf = (p: ExportParams): string[] =>
  p.columns ? splitCsv(p.columns) : [...DEFAULT_COLUMNS];

/** The name the download will have: the server's own function, fed with the names behind the chosen ids. */
export function previewFileName(
  p: ExportParams,
  lists: ListOptionDto[],
  categories: { id: number; name: string }[],
  format: ExportFormat,
): string {
  const nameOf = <T extends { id: number; name: string }>(rows: T[], csv?: string) =>
    splitCsv(csv).flatMap((id) => rows.find((r) => String(r.id) === id)?.name ?? []);
  return exportFileName({
    lists: nameOf(lists, p.lists),
    categories: nameOf(categories, p.categoryId),
    q: p.q?.trim() || undefined,
    unique: p.unique !== '0',
    generic: p.generic === '1',
    include: suffixList(p.include),
    exclude: suffixList(p.exclude),
    exported: p.exported === 'yes' || p.exported === 'no' ? p.exported : undefined,
    uploadedFrom: p.uploadedFrom,
    uploadedTo: p.uploadedTo,
    format,
  });
}
