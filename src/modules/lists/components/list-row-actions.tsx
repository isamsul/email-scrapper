'use client';

import { Eye, Play, RefreshCw } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { ActionButton } from '@/components/shared/action-button';
import { LinkPending } from '@/components/shared/link-pending';
import { buttonVariants } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { enqueueJobAction } from '../lists.actions';
import type { ListStatusValue } from '../lists.types';
import { DeleteListButton } from './delete-list-button';

interface Props {
  id: number;
  name: string;
  status: ListStatusValue;
}

/**
 * The icon buttons of a row in the lists table. "View details" comes first (a link, like the name). A list that
 * was only imported gets "Start scraping"; one that has been scraped gets "Scrape again" (every site is crawled
 * anew, after a confirmation). While a job is queued or running neither can be used. Delete stays last.
 */
export function ListRowActions({ id, name, status }: Props) {
  const busy = status === 'QUEUED' || status === 'RUNNING';
  const scraped = status === 'DONE' || status === 'FAILED';
  return (
    <div className="flex items-center justify-end gap-1">
      <Tooltip content="View details">
        <Link
          href={`/dashboard/lists/${id}` as Route}
          aria-label={`View ${name}`}
          className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
        >
          <Eye aria-hidden />
          <LinkPending />
        </Link>
      </Tooltip>
      {scraped ? (
        <Tooltip content="Scrape again">
          <ActionButton
            size="icon-sm"
            variant="ghost"
            aria-label={`Scrape ${name} again`}
            confirm={`Crawl every site of “${name}” again? Stored pages are revalidated.`}
            confirmLabel="Scrape again"
            action={() => enqueueJobAction({ listId: id, kind: 'SCRAPE', rescrape: true })}
          >
            <RefreshCw aria-hidden />
          </ActionButton>
        </Tooltip>
      ) : (
        <Tooltip content={busy ? 'A job is already queued or running' : 'Start scraping'}>
          <ActionButton
            size="icon-sm"
            variant="ghost"
            aria-label={`Start scraping ${name}`}
            disabled={busy}
            action={() => enqueueJobAction({ listId: id, kind: 'SCRAPE' })}
          >
            <Play aria-hidden />
          </ActionButton>
        </Tooltip>
      )}
      <DeleteListButton id={id} name={name} status={status} />
    </div>
  );
}
