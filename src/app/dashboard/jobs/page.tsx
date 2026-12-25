import { cn } from 'cn';
import { Briefcase } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AuthBoundary } from '@/components/layout/auth-boundary';
import { FILL_CARD, FillPage } from '@/components/layout/fill-page';
import { PageHeader } from '@/components/layout/page-header';
import { LinkPending } from '@/components/shared/link-pending';
import { LiveRefresh } from '@/components/shared/live-refresh';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { pageSizeProps } from '@/lib/page-size';
import { readPageSize } from '@/lib/page-size.server';
import { flatParams, hrefWith, type SearchParams } from '@/lib/search-params';
import { JobsTable } from '@/modules/jobs/components/jobs-table';
import { getJobCounts, getJobs } from '@/modules/jobs/jobs.queries';

export const metadata: Metadata = { title: 'Jobs' };

const FILTERS = [
  { value: undefined, label: 'All' },
  { value: 'RUNNING', label: 'Running' },
  { value: 'QUEUED', label: 'Queued' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'CRASHED', label: 'Worker-crashed' }, // not a job status: lists with sites still to retry
] as const;

export default async function JobsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = flatParams(await searchParams);
  const limit = await readPageSize('jobs', sp, 20);
  const [{ data: jobs, meta }, { data: counts }] = await Promise.all([
    getJobs({ ...sp, limit: String(limit) }),
    getJobCounts(),
  ]);
  const { CRASHED = 0, ...byStatus } = counts;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const selected = sp.crashed ? 'CRASHED' : sp.status;
  return (
    <AuthBoundary>
      <FillPage>
        <LiveRefresh />
        <PageHeader
          title="Jobs"
          description="The scrape queue. Lists run one at a time by default (Scraper config: lists in parallel); a stopped worker's job is resumed by another."
        />
        <Card className={FILL_CARD}>
          <nav
            aria-label="Filter jobs by status"
            className="flex shrink-0 flex-wrap gap-2 border-b px-5 py-3"
          >
            {FILTERS.map((f) => {
              const active = selected === f.value || (!selected && !f.value);
              const n = f.value === 'CRASHED' ? CRASHED : f.value ? (byStatus[f.value] ?? 0) : total;
              const query = f.value === 'CRASHED' ? { crashed: '1' } : { status: f.value };
              return (
                <Link
                  key={f.label}
                  href={hrefWith('/dashboard/jobs', {}, query) as Route}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                    active
                      ? 'border-primary bg-info-soft text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {f.label} <span className="tabular">{n}</span>
                  <LinkPending />
                </Link>
              );
            })}
          </nav>
          {jobs.length ? (
            <JobsTable jobs={jobs} fill />
          ) : (
            <EmptyState className="min-h-0 flex-1" icon={Briefcase} title="No jobs here" />
          )}
          {meta && meta.total !== null && (
            <div className="shrink-0 border-t px-5 py-3">
              <Pagination
                page={meta.page}
                totalPage={meta.totalPage ?? 1}
                total={meta.total}
                limit={meta.limit}
                href={(p) => hrefWith('/dashboard/jobs', sp, { page: p })}
                pageSize={pageSizeProps('jobs', '/dashboard/jobs', sp, limit)}
              />
            </div>
          )}
        </Card>
      </FillPage>
    </AuthBoundary>
  );
}
