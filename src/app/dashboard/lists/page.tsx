import { Download, ListChecks, Upload } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthBoundary } from '@/components/layout/auth-boundary';
import { FILL_CARD, FillPage } from '@/components/layout/fill-page';
import { PageHeader } from '@/components/layout/page-header';
import { FilterBar } from '@/components/shared/filter-bar';
import { LiveRefresh } from '@/components/shared/live-refresh';
import { UploadDateFilter } from '@/components/shared/upload-date-filter';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FormMultiSelect } from '@/components/ui/form-multi-select';
import { FormSelect } from '@/components/ui/form-select';
import { Pagination } from '@/components/ui/pagination';
import { pageSizeProps } from '@/lib/page-size';
import { readPageSize } from '@/lib/page-size.server';
import { flatParams, hrefWith, type SearchParams } from '@/lib/search-params';
import { getCategories } from '@/modules/categories/categories.queries';
import { ListBulkBar } from '@/modules/lists/components/list-bulk-bar';
import { ListSelectionProvider } from '@/modules/lists/components/list-selection';
import { ListsTable } from '@/modules/lists/components/lists-table';
import { getLists } from '@/modules/lists/lists.queries';
import { listStatusSchema, type ListFilter } from '@/modules/lists/lists.schema';

export const metadata: Metadata = { title: 'Lists' };

const STATUSES = ['IDLE', 'QUEUED', 'RUNNING', 'DONE', 'FAILED'] as const;
const PATH = '/dashboard/lists';
const FILTERS = ['q', 'categoryId', 'status', 'uploadedFrom', 'uploadedTo'] as const;

export default async function ListsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = flatParams(await searchParams);
  const limit = await readPageSize('lists', params, 20);
  const [{ data: lists, meta }, { data: categories }] = await Promise.all([
    getLists({ ...params, limit: String(limit) }),
    getCategories(),
  ]);
  const href = (patch: Record<string, string | number | undefined>) => hrefWith(PATH, params, patch);
  const ids = lists.map((l) => l.id);
  // The search and filters in the shape the bulk actions take, for "select all matching".
  const categoryIds = (params.categoryId ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const filter: ListFilter = {
    q: params.q?.trim() || undefined,
    categoryId: categoryIds.length ? categoryIds : undefined,
    status: listStatusSchema.safeParse(params.status).data,
    uploadedFrom: params.uploadedFrom,
    uploadedTo: params.uploadedTo,
    tz: params.tz,
  };
  const filtered = FILTERS.some((k) => params[k]);
  return (
    <AuthBoundary>
      <FillPage>
        <LiveRefresh />
        <PageHeader
          title="Lists"
          description="Every uploaded list, its status and the emails found."
          actions={
            <>
              <Link href="/dashboard/emails" className={buttonVariants({ variant: 'outline' })}>
                <Download aria-hidden /> Export
              </Link>
              <Link href="/dashboard/upload" className={buttonVariants()}>
                <Upload aria-hidden /> Upload lists
              </Link>
            </>
          }
        />
        <ListSelectionProvider ids={ids} total={meta?.total ?? ids.length} filter={filter}>
          <Card className={FILL_CARD}>
            <FilterBar
              action={PATH}
              q={params.q}
              placeholder="Search lists by name or file"
              hidden={{ sort: params.sort, order: params.order }}
              filtered={filtered}
              clearHref={href({
                ...Object.fromEntries(FILTERS.map((k) => [k, undefined])),
                tz: undefined,
                page: undefined,
              })}
            >
              <div className="w-52">
                <label htmlFor="categoryId" className="sr-only">
                  Categories
                </label>
                <FormMultiSelect
                  id="categoryId"
                  name="categoryId"
                  defaultValue={params.categoryId ?? ''}
                  placeholder="All categories"
                  noun="categories"
                  searchPlaceholder="Search categories…"
                  emptyText="No category found."
                  options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                />
              </div>
              <div className="w-36">
                <label htmlFor="status" className="sr-only">
                  Status
                </label>
                <FormSelect
                  autoSubmit
                  id="status"
                  name="status"
                  defaultValue={params.status ?? ''}
                  options={[
                    { value: '', label: 'Any status' },
                    ...STATUSES.map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() })),
                  ]}
                />
              </div>
              <UploadDateFilter from={params.uploadedFrom} to={params.uploadedTo} />
            </FilterBar>
            {lists.length ? (
              <ListsTable
                lists={lists}
                sort={params.sort ?? 'createdAt'}
                order={(params.order as 'asc' | 'desc' | undefined) ?? 'desc'}
                sortHref={(field, order) => href({ sort: field, order, page: undefined })}
              />
            ) : (
              <EmptyState
                className="min-h-0 flex-1"
                icon={ListChecks}
                title="No lists found"
                description={
                  filtered
                    ? 'Try other filters or another search.'
                    : 'Upload your first CSV list to get started.'
                }
              />
            )}
            {meta && meta.total !== null && (
              <div className="shrink-0 border-t px-5 py-3">
                <Pagination
                  page={meta.page}
                  totalPage={meta.totalPage ?? 1}
                  total={meta.total}
                  limit={meta.limit}
                  href={(p) => href({ page: p })}
                  pageSize={pageSizeProps('lists', PATH, params, limit)}
                />
              </div>
            )}
          </Card>
          <ListBulkBar categories={categories} />
        </ListSelectionProvider>
      </FillPage>
    </AuthBoundary>
  );
}
