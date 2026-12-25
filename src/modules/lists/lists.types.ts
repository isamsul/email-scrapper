export type ListStatusValue = 'IDLE' | 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';

export interface ListDto {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  sourceFile: string;
  siteCount: number;
  emailCount: number;
  status: ListStatusValue;
  /** When a file last added sites to the list. */
  uploadedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListSummaryDto {
  text: string;
  counts: Record<string, number>;
  reasons: Record<string, number>;
}

export interface ListDetailDto extends ListDto {
  summary: ListSummaryDto | null;
  states: { PENDING: number; DONE: number; FAILED: number };
  activeJobId: number | null;
}

export interface SiteDto {
  id: number;
  position: number;
  url: string;
  inputName: string | null;
  state: 'PENDING' | 'DONE' | 'FAILED';
  business: string | null;
  pages: number;
  emailCount: number;
  usedBrowser: boolean;
  error: string | null;
  errorDetail: string | null;
  scrapedAt: string | null;
}

export interface EmailRowDto {
  position: number;
  email: string;
  name: string;
  website: string;
  link: string;
}

/** What happened to each uploaded file. */
export interface ImportFileReport {
  file: string;
  list?: string;
  listId?: number;
  sites: number;
  added: number;
  invalid: number;
  duplicates: number;
  jobId?: number;
  error?: string;
}

/** The outcome of an action on several lists: how many it ran for, and which it skipped and why. */
export interface BulkResult {
  done: number;
  skipped: { id: number; name: string; reason: string }[];
}
