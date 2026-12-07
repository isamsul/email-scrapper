import { Briefcase, Inbox, ListChecks, Server, Upload } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { AuthBoundary } from '@/components/layout/auth-boundary';
import { PageHeader } from '@/components/layout/page-header';
import { LiveRefresh } from '@/components/shared/live-refresh';
import { StatCard } from '@/components/shared/stat-card';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { getStats } from '@/modules/dashboard/dashboard.queries';
import { JobsTable } from '@/modules/jobs/components/jobs-table';
import { getJobs } from '@/modules/jobs/jobs.queries';

export const metadata: Metadata = { title: 'Overview' };

export default async function OverviewPage() {
  // The jobs table shows relative times ("5 min ago"), which read the clock: render at request time.
  await connection();
  const [{ data: stats }, { data: jobs }] = await Promise.all([
    getStats(),
    getJobs({ limit: '8', sort: 'createdAt', order: 'desc' }),
  ]);
  const active = (stats.jobs.RUNNING ?? 0) + (stats.jobs.QUEUED ?? 0);
  return (
    <AuthBoundary>
      <LiveRefresh />
      <PageHeader
        title="Overview"
        description="Your lists, the job queue and the emails found so far."
        actions={
          <Link href="/dashboard/upload" className={buttonVariants()}>
            <Upload aria-hidden /> Upload lists
          </Link>
        }
      />
      <section aria-label="Totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Lists"
          value={stats.lists}
          icon={ListChecks}
          hint={`${stats.categories} categories`}
        />
        <StatCard label="Websites" value={stats.sites} icon={Inbox} />
        <StatCard label="Emails" value={stats.emails} icon={Inbox} hint="unique per list" />
        <StatCard
          label="Jobs active"
          value={active}
          icon={stats.workers ? Briefcase : Server}
          hint={
            stats.workers
              ? `${stats.jobs.RUNNING ?? 0} running · ${stats.workers} worker(s) online`
              : 'No worker is connected'
          }
        />
      </section>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Recent jobs</CardTitle>
          <Link href="/dashboard/jobs" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            All jobs
          </Link>
        </CardHeader>
        {jobs.length ? (
          <JobsTable jobs={jobs} caption="Recent jobs" wrapperClassName="max-h-none" />
        ) : (
          <CardContent>
            <EmptyState
              icon={Briefcase}
              title="No jobs yet"
              description="Upload a CSV list of websites and its scrape job appears here."
            />
          </CardContent>
        )}
      </Card>
    </AuthBoundary>
  );
}
