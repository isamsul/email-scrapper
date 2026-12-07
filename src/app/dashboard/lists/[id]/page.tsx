import { cn } from 'cn';
import { Inbox } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AuthBoundary } from '@/components/layout/auth-boundary';
import { FILL_CARD, FillPage } from '@/components/layout/fill-page';
import { PageHeader } from '@/components/layout/page-header';
import { FilterBar } from '@/components/shared/filter-bar';
import { LinkPending } from '@/components/shared/link-pending';
import { LiveRefresh } from '@/components/shared/live-refresh';
import { StatusBadge } from '@/components/shared/status-badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FormSelect } from '@/components/ui/form-select';
import { Pagination } from '@/components/ui/pagination';
import { pageSizeProps } from '@/lib/page-size';
import { readPageSize } from '@/lib/page-size.server';
import { flatParams, hrefWith, type SearchParams } from '@/lib/search-params';
import { EmailsTable } from '@/modules/lists/components/emails-table';
import { ListActions } from '@/modules/lists/components/list-actions';
import { ListSummary } from '@/modules/lists/components/list-summary';
import { SitesTable } from '@/modules/lists/components/sites-table';
import { getList, getListEmails, getListSites } from '@/modules/lists/lists.queries';

export const metadata: Metadata = { title: 'List' };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> };

export default async function ListPage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sp = flatParams(await searchParams);
  const tab = sp.tab === 'sites' ? 'sites' : 'emails';
  const limit = await readPageSize(`list-${tab}`, sp, 20);
  const query = {
    q: sp.q ?? '',
    page: sp.page ?? '1',
    limit: String(limit),
    ...(tab === 'sites' && sp.state ? { state: sp.state } : {}),
  };
  const [{ data: list }, rows] = await Promise.all([
    getList(id),
    tab === 'sites' ? getListSites(id, query) : getListEmails(id, query),
  ]);
  const path = `/dashboard/lists/${id}`;
  const href = (patch: Record<string, string | number | undefined>) => hrefWith(path, sp, patch);
  const tabLink = (t: 'emails' | 'sites', label: string) => (
    <Link
      href={hrefWith(path, {}, { tab: t === 'emails' ? undefined : t }) as Route}
      scroll={false}
      aria-current={tab === t ? 'page' : undefined}
      className={cn(
        'border-b-2 px-1 pb-2 text-sm font-medium transition-colors',
        tab === t
          ? 'border-primary text-foreground'
          : 'border-transparent text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
      <LinkPending />
    </Link>
  );
  return (
    <AuthBoundary>
      <FillPage className="h-auto min-h-[calc(100dvh-5rem)] sm:h-auto sm:min-h-[calc(100dvh-5.5rem)]">
        <LiveRefresh listId={id} />
        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-3">
              {list.name} <StatusBadge status={list.status} />
            </span>
          }
          description={`${list.categoryName} · ${list.sourceFile}`}
          actions={<ListActions list={list} />}
          actionsPlacement="below"
        />
        <div className="shrink-0">
          <ListSummary list={list} />
        </div>
        <Card className={`${FILL_CARD} mt-4 h-[44rem] max-h-[max(24rem,calc(100dvh-6rem))]`}>
          <nav aria-label="List data" className="flex shrink-0 gap-6 px-5 pt-4">
            {tabLink('emails', `Emails (${list.emailCount.toLocaleString()})`)}
            {tabLink('sites', `Websites (${list.siteCount.toLocaleString()})`)}
          </nav>
          <FilterBar
            action={path}
            q={sp.q}
            placeholder={tab === 'sites' ? 'Search websites' : 'Search emails, names or websites'}
            hidden={{ tab: tab === 'sites' ? 'sites' : undefined }}
            filtered={!!(sp.q || (tab === 'sites' && sp.state))}
            clearHref={hrefWith(path, {}, { tab: tab === 'sites' ? 'sites' : undefined })}
          >
            {tab === 'sites' && (
              <div className="w-36">
                <label htmlFor="state" className="sr-only">
                  State
                </label>
                <FormSelect
                  autoSubmit
                  id="state"
                  name="state"
                  defaultValue={sp.state ?? ''}
                  options={[
                    { value: '', label: 'Any state' },
                    { value: 'PENDING', label: 'Pending' },
                    { value: 'DONE', label: 'Done' },
                    { value: 'FAILED', label: 'Failed' },
                  ]}
                />
              </div>
            )}
          </FilterBar>
          {rows.data.length === 0 ? (
            <EmptyState
              className="min-h-0 flex-1"
              icon={Inbox}
              title={tab === 'sites' ? 'No websites match' : 'No emails yet'}
              description={
                tab === 'emails' && !sp.q ? 'Emails appear here when the list has been scraped.' : undefined
              }
            />
          ) : tab === 'sites' ? (
            <SitesTable fill rows={rows.data as Parameters<typeof SitesTable>[0]['rows']} />
          ) : (
            <EmailsTable fill rows={rows.data as Parameters<typeof EmailsTable>[0]['rows']} />
          )}
          {rows.meta && rows.meta.total !== null && (
            <div className="shrink-0 border-t px-5 py-3">
              <Pagination
                page={rows.meta.page}
                totalPage={rows.meta.totalPage ?? 1}
                total={rows.meta.total}
                limit={rows.meta.limit}
                href={(p) => href({ page: p })}
                scroll={false}
                pageSize={pageSizeProps(`list-${tab}`, path, sp, limit)}
              />
            </div>
          )}
        </Card>
      </FillPage>
    </AuthBoundary>
  );
}
