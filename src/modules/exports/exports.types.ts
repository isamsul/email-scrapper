/** One row of the emails table: the email, where it was found and in which list. */
export interface EmailRowDto {
  position: number;
  email: string;
  name: string;
  website: string;
  link: string;
  listId: number;
  listName: string;
  categoryName: string;
  /** When its list was uploaded. */
  uploadedAt: string;
  /** When the address was last in a finished download, from any list. */
  exportedAt: string | null;
}

/** What the export modal shows before the download. */
export interface ExportCountDto {
  rows: number;
  lists: number;
  /** Categories with at least one row: the files of a ZIP export. */
  categories: number;
}

/** A list the picker offers. */
export interface ListOptionDto {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
}
