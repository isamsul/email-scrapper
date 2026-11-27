import type { SiteResult } from '../engine/crawler';
import { undeliverable } from '../engine/mx';
import { assignRows, loadDomainBusiness, recheckSite } from '../engine/output';
import { summarize, type ListSummary } from '../engine/summary';
import { sitesRepository } from '../store/sites.repository';

/** The stored results with the current rules applied (and, with the MX check, undeliverable domains dropped). */
async function checkedResults(
  done: Map<string, SiteResult>,
  checkMx: boolean,
): Promise<{ checked: Map<string, SiteResult>; mxDropped?: string[] }> {
  const checked = new Map([...done].map(([site, r]) => [site, recheckSite(r)]));
  if (!checkMx) return { checked };
  const bad = await undeliverable([...checked.values()].flatMap((r) => r.emails.map((e) => e.email)));
  for (const [s, r] of checked) {
    if (r.emails.some((e) => bad.has(e.email)))
      checked.set(s, { ...r, emails: r.emails.filter((e) => !bad.has(e.email)) });
  }
  return { checked, mxDropped: [...bad].sort() };
}

/**
 * Rebuilds a list's output rows (list_emails) and summary from every stored site result, with the current
 * email and naming rules (the CLI's CSV + summary step). The stored results themselves are never changed.
 */
export async function buildOutput(
  listId: number,
  checkMx: boolean,
  mode: string,
  startedAt: number,
  reloadNames = true, // false when the caller already loaded the business names (bulk import)
): Promise<ListSummary> {
  const [rows, list] = await Promise.all([
    sitesRepository.listSites(listId),
    sitesRepository.listName(listId),
  ]);
  const sites = rows.map((r) => r.url);
  const done = new Map(
    rows.filter((r) => r.state !== 'PENDING').map((r) => [r.url, sitesRepository.toResult(r)]),
  );
  const names = new Map(rows.filter((r) => r.inputName).map((r) => [r.url, r.inputName!]));
  const { checked, mxDropped } = await checkedResults(done, checkMx);
  await loadDomainBusiness(() => sitesRepository.businessNames(), reloadNames);
  const assigned = assignRows(sites, checked, names);
  const label = list ? `${list.category.name}/${list.name}` : `list ${listId}`;
  const summary = summarize(label, sites, checked, assigned, mode, startedAt, mxDropped);
  await sitesRepository.replaceOutput(listId, assigned.rows, summary);
  return summary;
}
