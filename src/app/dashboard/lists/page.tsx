import { ListChecks, Upload } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { FILL_CARD, FillPage } from '@/components/layout/fill-page';
import { PageHeader } from '@/components/layout/page-header';
import { FilterBar } from '@/components/shared/filter-bar';
import { LiveRefresh } from '@/components/shared/live-refresh';
import { StatusBadge } from '@/components/shared/status-badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { NativeSelect } from '@/components/ui/native-select';
import { Pagination } from '@/components/ui/pagination';
import { SortHeader, Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatRelative } from '@/lib/format';
import { flatParams, hrefWith, type SearchParams } from '@/lib/search-params';
import { getCategories } from '@/modules/categories/categories.queries';
import { DeleteListButton } from '@/modules/lists/components/delete-list-button';
import { getLists } from '@/modules/lists/lists.queries';

export const metadata: Metadata = { title: 'Lists' };

const STATUSES = ['IDLE', 'QUEUED', 'RUNNING', 'DONE', 'FAILED'] as const;

export default async function ListsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = flatParams(await searchParams);
  const [{ data: lists, meta }, { data: categories }] = await Promise.all([
    getLists(params),
    getCategories(),
  ]);
  const href = (patch: Record<string, string | number | undefined>) =>
    hrefWith('/dashboard/lists', params, patch);
  const sortHref = (field: string, order: 'asc' | 'desc') => href({ sort: field, order, page: undefined });
  const sort = params.sort ?? 'createdAt';
  const order = (params.order as 'asc' | 'desc' | undefined) ?? 'desc';
  return (
    <FillPage>
      <LiveRefresh />
      <PageHeader
        title="Lists"
        description="Every uploaded list, its status and the emails found."
        actions={
          <Link href="/dashboard/upload" className={buttonVariants()}>
            <Upload aria-hidden /> Upload lists
          </Link>
        }
      />
      <Card className={FILL_CARD}>
        <FilterBar
          action="/dashboard/lists"
          q={params.q}
          placeholder="Search lists by name or file"
          hidden={{ sort: params.sort, order: params.order }}
          filtered={!!(params.q || params.categoryId || params.status)}
          clearHref={href({ q: undefined, categoryId: undefined, status: undefined, page: undefined })}
        >
          <div className="w-44">
            <label htmlFor="categoryId" className="sr-only">
              Category
            </label>
            <NativeSelect id="categoryId" name="categoryId" defaultValue={params.categoryId ?? ''}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="w-36">
            <label htmlFor="status" className="sr-only">
              Status
            </label>
            <NativeSelect id="status" name="status" defaultValue={params.status ?? ''}>
              <option value="">Any status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0] + s.slice(1).toLowerCase()}
                </option>
              ))}
            </NativeSelect>
          </div>
        </FilterBar>
        {lists.length ? (
          <Table caption="Lists" fill>
            <THead>
              <Tr>
                <SortHeader label="Name" field="name" sort={sort} order={order} href={sortHref} />
                <Th>Category</Th>
                <Th>Status</Th>
                <SortHeader
                  label="Sites"
                  field="siteCount"
                  sort={sort}
                  order={order}
                  href={sortHref}
                  className="text-right"
                />
                <SortHeader
                  label="Emails"
                  field="emailCount"
                  sort={sort}
                  order={order}
                  href={sortHref}
                  className="text-right"
                />
                <SortHeader label="Updated" field="updatedAt" sort={sort} order={order} href={sortHref} />
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </Tr>
            </THead>
            <TBody>
              {lists.map((l) => (
                <Tr key={l.id}>
                  <Td>
                    <Link
                      href={`/dashboard/lists/${l.id}` as Route}
                      className="font-medium hover:text-primary hover:underline"
                    >
                      {l.name}
                    </Link>
                  </Td>
                  <Td className="text-muted-foreground">{l.categoryName}</Td>
                  <Td>
                    <StatusBadge status={l.status} />
                  </Td>
                  <Td className="text-right tabular">{l.siteCount.toLocaleString()}</Td>
                  <Td className="text-right tabular">{l.emailCount.toLocaleString()}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">
                    <time dateTime={l.updatedAt}>{formatRelative(l.updatedAt)}</time>
                  </Td>
                  <Td className="text-right">
                    <DeleteListButton id={l.id} name={l.name} status={l.status} />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState
            className="min-h-0 flex-1"
            icon={ListChecks}
            title="No lists found"
            description={params.q ? 'Try another search.' : 'Upload your first CSV list to get started.'}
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
            />
          </div>
        )}
      </Card>
    </FillPage>
  );
}
