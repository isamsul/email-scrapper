'use client';

import { Download, Hammer, Play, RefreshCw, RotateCcw, Square, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ActionButton } from '@/components/shared/action-button';
import { buttonVariants } from '@/components/ui/button';
import { useIsAdmin } from '@/providers/auth-provider';
import { cancelJobAction } from '@/modules/jobs/jobs.actions';
import type { JobKindValue } from '@/modules/jobs/jobs.schema';
import { deleteListAction, enqueueJobAction } from '../lists.actions';
import type { ListDetailDto } from '../lists.types';

interface Props {
  list: Pick<ListDetailDto, 'id' | 'name' | 'activeJobId' | 'summary' | 'states'>;
}

/** What can be done with a list: start, retry or rebuild a job, cancel the running one, export, delete. */
export function ListActions({ list }: Props) {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const c = list.summary?.counts ?? {};
  const queue =
    (kind: JobKindValue, rescrape = false) =>
    () =>
      enqueueJobAction({ listId: list.id, kind, rescrape });

  if (list.activeJobId) {
    const id = list.activeJobId;
    return (
      <ActionButton
        variant="outline"
        action={() => cancelJobAction(id)}
        confirm="Stop the job of this list? Sites in progress are not stored."
        confirmLabel="Stop job"
        confirmDestructive
      >
        <Square aria-hidden /> Cancel job
      </ActionButton>
    );
  }
  const scraped = list.states.DONE + list.states.FAILED > 0;
  return (
    <>
      {list.states.PENDING > 0 && (
        <ActionButton action={queue(scraped ? 'NEW_ONLY' : 'SCRAPE')}>
          <Play aria-hidden /> {scraped ? `Scrape ${list.states.PENDING} new sites` : 'Start scraping'}
        </ActionButton>
      )}
      {scraped && (
        <ActionButton
          variant="outline"
          action={queue('SCRAPE', true)}
          confirm="Crawl every site of this list again? Stored pages are revalidated."
          confirmLabel="Re-scrape all"
        >
          <RefreshCw aria-hidden /> Re-scrape all
        </ActionButton>
      )}
      {(c.failed ?? 0) > 0 && (
        <ActionButton variant="outline" action={queue('RETRY_FAILED')}>
          <RotateCcw aria-hidden /> Retry {c.failed} failed
        </ActionButton>
      )}
      {(c.rateLimitedSites ?? 0) > 0 && (
        <ActionButton variant="outline" action={queue('RETRY_RATE_LIMITED')}>
          <RotateCcw aria-hidden /> Retry rate-limited
        </ActionButton>
      )}
      {(c.outOfTimeSites ?? 0) > 0 && (
        <ActionButton variant="outline" action={queue('RETRY_BUDGET')}>
          <Play aria-hidden /> Continue out-of-time
        </ActionButton>
      )}
      {(c.cappedSites ?? 0) > 0 && (
        <ActionButton variant="outline" action={queue('RETRY_CAPPED')}>
          <Play aria-hidden /> Continue capped
        </ActionButton>
      )}
      {scraped && (
        <ActionButton variant="ghost" action={queue('REBUILD')}>
          <Hammer aria-hidden /> Rebuild output
        </ActionButton>
      )}
      <Link
        href={`/dashboard/exports?lists=${list.id}` as Route}
        className={buttonVariants({ variant: 'secondary' })}
      >
        <Download aria-hidden /> Export
      </Link>
      {isAdmin && (
        <ActionButton
          variant="ghost"
          className="text-destructive hover:bg-destructive-soft"
          confirm={`Delete “${list.name}” and all its results? This cannot be undone.`}
          confirmLabel="Delete list"
          confirmDestructive
          action={async () => {
            const res = await deleteListAction(list.id);
            if (res.ok) router.push('/dashboard/lists');
            return res;
          }}
        >
          <Trash2 aria-hidden /> Delete
        </ActionButton>
      )}
    </>
  );
}
