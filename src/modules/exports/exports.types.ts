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
}

/** What the export modal shows before the download. */
export interface ExportCountDto {
  rows: number;
  lists: number;
}

/** A list the picker offers. */
export interface ListOptionDto {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
}
