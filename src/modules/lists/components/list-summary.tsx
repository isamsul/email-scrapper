import { StatCard } from '@/components/shared/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, CheckCircle2, Globe, Inbox } from 'lucide-react';
import type { ListDetailDto } from '../lists.types';

/** The list's counts and the text summary of its last job. */
export function ListSummary({ list }: { list: ListDetailDto }) {
  const c = list.summary?.counts ?? {};
  return (
    <div className="grid gap-4">
      <section aria-label="List totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Websites"
          value={list.siteCount}
          icon={Globe}
          hint={`${list.states.PENDING.toLocaleString()} not scraped yet`}
        />
        <StatCard
          label="Emails"
          value={list.emailCount}
          icon={Inbox}
          hint={c.withEmails !== undefined ? `from ${c.withEmails} sites` : undefined}
        />
        <StatCard
          label="Scraped"
          value={list.states.DONE}
          icon={CheckCircle2}
          hint={c.noEmails !== undefined ? `${c.noEmails} with no emails` : undefined}
        />
        <StatCard
          label="Failed"
          value={list.states.FAILED}
          icon={AlertTriangle}
          hint={
            Object.entries(list.summary?.reasons ?? {})
              .map(([k, v]) => `${k} ${v}`)
              .join(', ') || undefined
          }
        />
      </section>
      {list.summary && (
        <Card>
          <CardHeader>
            <CardTitle>Last run summary</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto font-mono text-xs leading-relaxed whitespace-pre-wrap text-muted-foreground">
              {list.summary.text}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
