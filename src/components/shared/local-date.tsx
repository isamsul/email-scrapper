'use client';

import { useTimeZone } from '@/hooks/use-time-zone';

/** A day in the reader's own time zone ("Dec 25, 2026"), with the exact time in its title. A dash when there is none. */
export function LocalDate({ iso }: { iso: string | null | undefined }) {
  const timeZone = useTimeZone() || 'UTC';
  if (!iso) return '—';
  const at = new Date(iso);
  const text = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en', { ...o, timeZone }).format(at);
  return (
    <time dateTime={iso} title={text({ dateStyle: 'full', timeStyle: 'short' })}>
      {text({ dateStyle: 'medium' })}
    </time>
  );
}
