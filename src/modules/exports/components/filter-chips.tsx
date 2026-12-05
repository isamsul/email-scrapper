import { X } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { LinkPending } from '@/components/shared/link-pending';

export interface Chip {
  label: string;
  /** The page without this filter. */
  href: string;
}

/** The domain-ending filters that are set, each removable with one click (a link, so it works without JavaScript). */
export function FilterChips({ chips }: { chips: Chip[] }) {
  if (!chips.length) return null;
  return (
    <ul aria-label="Active domain filters" className="flex shrink-0 flex-wrap gap-2 border-b px-5 py-2">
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
