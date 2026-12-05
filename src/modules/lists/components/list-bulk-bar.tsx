'use client';

import { cn } from 'cn';
import {
  ChevronUp,
  Hammer,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { ActionButton } from '@/components/shared/action-button';
import { Button, buttonVariants } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { Tooltip } from '@/components/ui/tooltip';
import { useIsAdmin } from '@/providers/auth-provider';
import { bulkDeleteListsAction, bulkListAction } from '../lists.actions';
import type { BulkActionInput } from '../lists.schema';
import { useListSelection } from './list-selection';
import { SelectedCount, SelectMatching } from './select-matching';

type Kind = BulkActionInput['action'];

interface ItemProps {
  label: string;
  hint: string;
  icon: LucideIcon;
  action: () => ReturnType<typeof bulkListAction>;
  confirm?: string;
  confirmLabel?: string;
  destructive?: boolean;
  /** Menu rows are full width with the label always visible; on narrower screens the bar shows icons only. */
  menu?: boolean;
}

function Item({ label, hint, icon: Icon, action, confirm, confirmLabel, destructive, menu }: ItemProps) {
  const button = (
    <ActionButton
      size="sm"
      variant="ghost"
      aria-label={label}
      action={action}
      confirm={confirm}
      confirmLabel={confirmLabel}
      confirmDestructive={destructive}
      className={cn(
        menu ? 'w-full justify-start' : 'max-xl:w-8 max-xl:px-0',
        destructive && 'text-destructive hover:bg-destructive-soft',
      )}
    >
      <Icon aria-hidden />
      <span className={cn(!menu && 'max-xl:sr-only')}>{label}</span>
    </ActionButton>
  );
  return menu ? button : <Tooltip content={hint}>{button}</Tooltip>;
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />;

/**
 * The floating bar that appears when rows of the lists table are ticked: the same actions a single list offers,
 * for all ticked lists at once, plus delete. Each list is judged on its own, so one it does not apply to is
 * skipped (and named in the toast) while the others run.
 */
export function ListBulkBar() {
  const { selected, total, filter, allMatching, clear } = useListSelection();
  const isAdmin = useIsAdmin();
  const n = allMatching ? total : selected.length;
  /** Which lists an action covers: all that match the filters, or the ticked ones. */
  const target = allMatching ? { filter } : { ids: selected };

  useEffect(() => {
    if (!n) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
      // Esc in a search field, or in the "More" menu, only closes that.
      if (e.target instanceof HTMLInputElement || (e.target as Element).closest?.('details')) return;
      clear();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [n, clear]);

  if (!n) return null;
  const run = (action: Kind) => async () => {
    const res = await bulkListAction({ ...target, action });
    if (res.ok) clear();
    return res;
  };
  const noun = n === 1 ? 'list' : 'lists';
  return (
    <div
      role="toolbar"
      aria-label="Actions for the selected lists"
      // Centered with auto margins, not a translate: a transformed ancestor would become the containing block of the
      // tooltips (position: fixed) and push their bubbles out of place. From `lg` it centers in the area beside the sidebar.
      className="fixed inset-x-0 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-0.5 rounded-xl border bg-surface-raised p-1.5 shadow-lg motion-safe:animate-slide-up lg:left-60 lg:max-w-[calc(100vw-17rem)]"
    >
      <SelectedCount />
      <Tooltip content="Clear selection (Esc)">
        <Button size="icon-sm" variant="ghost" aria-label="Clear selection" onClick={clear}>
          <X aria-hidden />
        </Button>
      </Tooltip>
      <SelectMatching />
      <Divider />
      <Item
        label="Scrape"
        icon={Play}
        hint={`Queue a scrape job for the selected ${noun}`}
        action={run('scrape')}
      />
      <Item
        label="Re-scrape"
        icon={RefreshCw}
        hint="Crawl every site of the selected lists again"
        action={run('rescrape')}
        confirm={`Crawl every site of the ${n} selected ${noun} again? Stored pages are revalidated.`}
        confirmLabel="Re-scrape all"
      />
      <Item
        label="Rebuild"
        icon={Hammer}
        hint="Rebuild the output rows from the stored results"
        action={run('REBUILD')}
      />
      <Disclosure
        className="relative"
        summaryLabel="More actions"
        summaryClassName={cn(
          buttonVariants({ variant: 'ghost', size: 'sm' }),
          'cursor-pointer list-none [&::-webkit-details-marker]:hidden',
        )}
        summary={
          <>
            <span className="max-xl:sr-only">More</span>
            <ChevronUp aria-hidden />
          </>
        }
      >
        <div className="absolute right-0 bottom-full mb-2 grid w-56 gap-0.5 rounded-lg border bg-surface-raised p-1 shadow-lg motion-safe:animate-scale-in">
          <Item menu label="Retry failed" icon={RotateCcw} hint="" action={run('RETRY_FAILED')} />
          <Item menu label="Retry rate-limited" icon={RotateCcw} hint="" action={run('RETRY_RATE_LIMITED')} />
          <Item menu label="Continue out-of-time" icon={Play} hint="" action={run('RETRY_BUDGET')} />
          <Item menu label="Continue capped" icon={Play} hint="" action={run('RETRY_CAPPED')} />
        </div>
      </Disclosure>
      <Divider />
      <Item
        label="Cancel jobs"
        icon={Square}
        hint="Stop the running or queued job of the selected lists"
        action={run('cancel')}
        confirm={`Stop the jobs of the ${n} selected ${noun}? Sites in progress are not stored.`}
        confirmLabel="Stop jobs"
        destructive
      />
      {isAdmin && (
        <Item
          label="Delete"
          icon={Trash2}
          hint="Delete the selected lists and all their results"
          action={async () => {
            const res = await bulkDeleteListsAction(target);
            if (res.ok) clear();
            return res;
          }}
          confirm={`Delete the ${n} selected ${noun} and all their results? Lists with an active job are skipped. This cannot be undone.`}
          confirmLabel="Delete lists"
          destructive
        />
      )}
    </div>
  );
}
