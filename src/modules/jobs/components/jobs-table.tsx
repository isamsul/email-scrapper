import { Eye } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { LinkPending } from '@/components/shared/link-pending';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { Tooltip } from '@/components/ui/tooltip';
import { formatRelative } from '@/lib/format';
import { JOB_KIND_LABEL, type JobDto } from '../jobs.types';
import { JobActions } from './job-actions';

/** Jobs with their live progress. Server-rendered; only the action buttons are client components. */
interface JobsTableProps {
  jobs: JobDto[];
  caption?: string;
  /** Overrides the scroll wrapper's classes (the Overview shows a short list and lets the page scroll). */
  wrapperClassName?: string;
  /** Fill the remaining page height (jobs page). */
  fill?: boolean;
}

export function JobsTable({ jobs, caption = 'Scrape jobs', wrapperClassName, fill }: JobsTableProps) {
  return (
    <Table caption={caption} wrapperClassName={wrapperClassName} fill={fill}>
      <THead>
        <Tr>
          <Th>List</Th>
          <Th>Kind</Th>
          <Th>Status</Th>
          <Th className="w-48">Progress</Th>
          <Th className="text-right">Emails</Th>
          <Th>Queued</Th>
          <Th>
            <span className="sr-only">Actions</span>
          </Th>
        </Tr>
      </THead>
      <TBody>
        {jobs.map((j) => (
          <Tr key={j.id}>
            <Td className="max-w-64">
              <Link
                href={`/dashboard/lists/${j.listId}` as Route}
                className="font-medium hover:text-primary hover:underline"
              >
                {j.listName}
              </Link>
              <p className="truncate text-xs text-muted-foreground">{j.categoryName}</p>
            </Td>
            <Td className="whitespace-nowrap">{JOB_KIND_LABEL[j.kind]}</Td>
            <Td>
              <StatusBadge status={j.status} />
              {j.crashedSites > 0 && (
                <Badge tone="danger" className="mt-1 flex w-fit whitespace-nowrap">
                  {j.crashedSites.toLocaleString()} worker-crashed
                </Badge>
              )}
              {j.error && j.status !== 'COMPLETED' && (
                <p className="mt-1 max-w-48 truncate text-xs text-destructive" title={j.error}>
                  {j.error}
                </p>
              )}
            </Td>
            <Td>
              <div className="grid gap-1">
                <Progress value={j.sitesDone} max={j.sitesTotal || 1} label={`Progress of ${j.listName}`} />
                <span className="text-xs text-muted-foreground tabular">
                  {j.sitesDone.toLocaleString()} / {j.sitesTotal.toLocaleString()} sites
                </span>
              </div>
            </Td>
            <Td className="text-right tabular">{j.emailsFound.toLocaleString()}</Td>
            <Td className="whitespace-nowrap text-muted-foreground">
              <time dateTime={j.createdAt}>{formatRelative(j.createdAt)}</time>
            </Td>
            <Td className="text-right">
              <div className="flex items-center justify-end gap-1">
                <Tooltip content="View list details">
                  <Link
                    href={`/dashboard/lists/${j.listId}` as Route}
                    aria-label={`View ${j.listName}`}
                    className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
                  >
                    <Eye aria-hidden />
                    <LinkPending />
                  </Link>
                </Tooltip>
                <JobActions
                  id={j.id}
                  status={j.status}
                  priority={j.priority}
                  listId={j.listId}
                  crashedSites={j.crashedSites}
                />
              </div>
            </Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
