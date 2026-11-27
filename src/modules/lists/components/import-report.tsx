import { CheckCircle2, XCircle } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ImportFileReport } from '../lists.types';

/** What happened to each uploaded file. */
export function ImportReport({ reports }: { reports: ImportFileReport[] }) {
  return (
    <section
      aria-label="Import results"
      className="grid gap-2 rounded-xl border bg-surface p-4 motion-safe:animate-slide-up"
    >
      <h2 className="font-medium">Import results</h2>
      <ul className="grid gap-2">
        {reports.map((r) => (
          <li key={r.file} className="flex items-start gap-3 text-sm">
            {r.error ? (
              <XCircle aria-hidden className="mt-0.5 size-4 text-destructive" />
            ) : (
              <CheckCircle2 aria-hidden className="mt-0.5 size-4 text-success" />
            )}
            <div>
              <p className="font-medium">
                {r.listId ? (
                  <Link href={`/dashboard/lists/${r.listId}` as Route} className="hover:underline">
                    {r.list}
                  </Link>
                ) : (
                  r.file
                )}
              </p>
              <p className="text-muted-foreground">
                {r.error ??
                  `${r.sites} websites, ${r.added} new${r.duplicates ? `, ${r.duplicates} duplicates skipped` : ''}${r.invalid ? `, ${r.invalid} invalid` : ''}${r.jobId ? ' · job queued' : ''}`}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
