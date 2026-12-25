import { X } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { LinkPending } from '@/components/shared/link-pending';
import { uploadDatesText } from '@/lib/date-range';
import { EXPORT_STATUS_OPTIONS, suffixList } from './export-params';

export interface Chip {
  label: string;
  /** The page without this filter. */
  href: string;
}

const endings = (csv?: string) =>
  suffixList(csv)
    .map((s) => `.${s}`)
    .join(', ');

/** A chip for every filter the bar shows only as an icon; `without` builds the page's address minus those keys. */
export function emailChips(
  params: Record<string, string>,
  without: (patch: Record<string, undefined>) => string,
): Chip[] {
  const chip = (label: string, ...keys: string[]): Chip => ({
    label,
    href: without(Object.fromEntries([...keys, 'page'].map((k) => [k, undefined]))),
  });
  const dates = uploadDatesText(params);
  const status = params.exported && EXPORT_STATUS_OPTIONS.find((o) => o.value === params.exported)?.label;
  return [
    ...(dates ? [chip(`Uploaded ${dates}`, 'uploadedFrom', 'uploadedTo', 'tz')] : []),
    ...(status ? [chip(status, 'exported')] : []),
    ...(params.include ? [chip(`Only ${endings(params.include)}`, 'include')] : []),
    ...(params.exclude ? [chip(`Leave out ${endings(params.exclude)}`, 'exclude')] : []),
    ...(params.generic === '1' ? [chip('Generic endings', 'generic')] : []),
  ];
}

/** The filters that are set, each removable with one click (a link, so it works without JavaScript). */
export function FilterChips({ chips }: { chips: Chip[] }) {
  if (!chips.length) return null;
  return (
    <ul aria-label="Active filters" className="flex shrink-0 flex-wrap gap-2 border-b px-5 py-2">
      {chips.map((c) => (
        <li key={c.label}>
          <Link
            href={c.href as Route}
            aria-label={`Remove filter: ${c.label}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            {c.label}
            <X aria-hidden className="size-3" />
            <LinkPending />
          </Link>
        </li>
      ))}
    </ul>
  );
}
