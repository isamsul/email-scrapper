/**
 * Neutralises spreadsheet formulas. Names come from third-party page titles, so a site titled
 * "=HYPERLINK(...)" would otherwise become a live formula when the CSV is opened in Excel or Sheets.
 * (Its own module so the web app's export can use it without loading the naming word lists.)
 */
export function safeCell(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}
