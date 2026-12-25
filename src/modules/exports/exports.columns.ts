/** The CSV columns an export can have, in the order they are written. */
export const EXPORT_COLUMNS = ['name', 'email', 'website', 'link', 'list', 'category'] as const;
export type ExportColumn = (typeof EXPORT_COLUMNS)[number];

/** What an export has unless told otherwise; the rest ("Found on" link, list, category) are opt-in. */
export const DEFAULT_COLUMNS: ExportColumn[] = ['name', 'email', 'website'];
