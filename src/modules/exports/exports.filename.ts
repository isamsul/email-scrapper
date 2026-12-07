/** What the file name says about the rows: the same for the download and for the modal's preview. */
export interface FileNameParts {
  /** Names of the lists chosen by hand. */
  lists: string[];
  /** Names of the categories chosen. */
  categories: string[];
  q?: string;
  unique: boolean;
  generic: boolean;
  include: string[];
  exclude: string[];
}

function base({ lists, categories }: Pick<FileNameParts, 'lists' | 'categories'>): string {
  if (lists.length === 1) return lists[0]!;
  if (lists.length > 1) return `${lists.length}-lists`;
  if (categories.length === 1) return categories[0]!;
  if (categories.length > 1) return `${categories.length}-categories`;
  return 'all-emails';
}

/** `healthcare.unique.incl-au.csv`: says what the file holds. */
export function exportFileName(p: FileNameParts): string {
  const parts = [
    base(p),
    p.unique ? 'unique' : '',
    p.generic ? 'generic' : '',
    p.include.length ? `incl-${p.include.join('-')}` : '',
    p.exclude.length ? `excl-${p.exclude.join('-')}` : '',
    p.q ? `search-${p.q}` : '',
  ];
  return `${parts
    .filter(Boolean)
    .join('.')
    .replace(/[^\w.-]+/g, '_')
    .slice(0, 150)}.csv`;
}
