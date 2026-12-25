'use client';

import { Download, Hammer, Play, RefreshCw, RotateCcw, Square, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ActionButton } from '@/components/shared/action-button';
import { buttonVariants } from '@/components/ui/button';
import { useIsAdmin } from '@/providers/auth-provider';
import { cancelJobAction } from '@/modules/jobs/jobs.actions';
import { deleteListAction, enqueueJobAction } from '../lists.actions';
import { canRun, planAction, type ListAction } from '../lists.rules';
import type { ListDetailDto } from '../lists.types';

interface Props {
  list: Pick<ListDetailDto, 'id' | 'name' | 'activeJobId' | 'summary' | 'states'>;
}

/**
 * What can be done with a list: start, retry or rebuild a job, cancel the running one, export, delete. Which
 * buttons show comes from `planAction`, the same rule the bulk actions use. All are bordered and compact so the
 * whole group fits on one line.
 */
export function ListActions({ list }: Props) {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const c = list.summary?.counts ?? {};
  const queue = (action: ListAction) => () => {
    const plan = planAction(list, action);
    if ('skip' in plan) throw new Error(plan.skip);
    return enqueueJobAction({ listId: list.id, kind: plan.kind, rescrape: plan.rescrape });
  };
  const show = (action: ListAction) => canRun(list, action);
  const scraped = list.states.DONE + list.states.FAILED > 0;

  const exportLink = (
    <Link
      href={`/dashboard/emails?lists=${list.id}&unique=0` as Route}
      className={buttonVariants({ variant: 'outline', size: 'sm' })}
    >
      <Download aria-hidden /> Export
    </Link>
  );
  const deleteButton = isAdmin && (
    <ActionButton
      size="sm"
      variant="outline"
      className="text-destructive hover:border-destructive/40 hover:bg-destructive-soft"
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
  );

  if (list.activeJobId) {
    const id = list.activeJobId;
    return (
      <>
        <ActionButton
          size="sm"
          variant="outline"
          action={() => cancelJobAction(id)}
          confirm="Stop the job of this list? Sites in progress are not stored."
          confirmLabel="Stop job"
          confirmDestructive
        >
          <Square aria-hidden /> Cancel job
        </ActionButton>
      </>
    );
  }
  return (
    <>
      {show('scrape') && (
        <ActionButton size="sm" action={queue('scrape')}>
          <Play aria-hidden /> {scraped ? `Scrape ${list.states.PENDING} new sites` : 'Start scraping'}
        </ActionButton>
      )}
      {show('rescrape') && (
        <ActionButton
          size="sm"
          variant="outline"
          action={queue('rescrape')}
          confirm="Crawl every site of this list again? Stored pages are revalidated."
          confirmLabel="Re-scrape all"
        >
          <RefreshCw aria-hidden /> Re-scrape all
        </ActionButton>
      )}
      {show('RETRY_FAILED') && (
        <ActionButton size="sm" variant="outline" action={queue('RETRY_FAILED')}>
          <RotateCcw aria-hidden /> Retry {c.failed} failed
        </ActionButton>
      )}
      {show('RETRY_RATE_LIMITED') && (
        <ActionButton size="sm" variant="outline" action={queue('RETRY_RATE_LIMITED')}>
          <RotateCcw aria-hidden /> Retry rate-limited
        </ActionButton>
      )}
      {show('RETRY_BUDGET') && (
        <ActionButton size="sm" variant="outline" action={queue('RETRY_BUDGET')}>
          <Play aria-hidden /> Continue out-of-time
        </ActionButton>
      )}
      {show('RETRY_CAPPED') && (
        <ActionButton size="sm" variant="outline" action={queue('RETRY_CAPPED')}>
          <Play aria-hidden /> Continue capped
        </ActionButton>
      )}
      {show('RETRY_CRASHED') && (
        <ActionButton size="sm" variant="outline" action={queue('RETRY_CRASHED')}>
          <RotateCcw aria-hidden /> Retry {list.summary?.reasons?.['worker-crashed']} worker-crashed
        </ActionButton>
      )}
      {show('REBUILD') && (
        <ActionButton size="sm" variant="outline" action={queue('REBUILD')}>
          <Hammer aria-hidden /> Rebuild output
        </ActionButton>
      )}
      {exportLink}
      {deleteButton}
    </>
  );
}
