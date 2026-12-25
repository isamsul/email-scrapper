import { Mail } from 'lucide-react';
import type { Metadata } from 'next';
import { FILL_CARD, FillPage } from '@/components/layout/fill-page';
import { PageHeader } from '@/components/layout/page-header';
import { FilterBar } from '@/components/shared/filter-bar';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { pageSizeProps } from '@/lib/page-size';
import { readPageSize } from '@/lib/page-size.server';
import { flatParams, hrefWith, type SearchParams } from '@/lib/search-params';
import { getCategories } from '@/modules/categories/categories.queries';
import { AllEmailsTable } from '@/modules/exports/components/all-emails-table';
import { EmailsFilters } from '@/modules/exports/components/emails-filters';
import { ExportDialog } from '@/modules/exports/components/export-dialog';
import { pickFilter, suffixList } from '@/modules/exports/components/export-params';
import { FilterChips, type Chip } from '@/modules/exports/components/filter-chips';
import { getEmails, getListOptions } from '@/modules/exports/exports.queries';
import { emailFilterSchema } from '@/modules/exports/exports.schema';

export const metadata: Metadata = { title: 'Emails' };

const PATH = '/dashboard/emails';
const FILTERS = [
  'q',
  'categoryId',
  'lists',
  'include',
  'exclude',
  'generic',
  'exported',
  'uploadedFrom',
  'uploadedTo',
] as const;

const ERRORS: Record<string, string> = {
  empty: 'No lists match those options, so there is nothing to export.',
  invalid:
    'A filter is not valid. Domain endings are comma-separated, such as .au, .nz; the end date must not be before the start date.',
  failed: 'The export could not be created. Try again.',
};

const endings = (csv?: string) =>
  suffixList(csv)
    .map((s) => `.${s}`)
    .join(', ');

export default async function EmailsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = flatParams(await searchParams);
  const limit = await readPageSize('emails', params, 50);
  const valid = emailFilterSchema.safeParse(params).success;
  const [{ data: categories }, { data: lists }, emails] = await Promise.all([
    getCategories(),
    getListOptions(),
    valid ? getEmails({ ...params, limit: String(limit) }) : null,
  ]);
  const href = (patch: Record<string, string | number | undefined>) => hrefWith(PATH, params, patch);
  const meta = emails?.meta;
  const rows = emails?.data ?? [];
  const filtered = FILTERS.some((k) => params[k]);
  const chips: Chip[] = [
    ...(params.include
      ? [{ label: `Only ${endings(params.include)}`, href: href({ include: undefined, page: undefined }) }]
      : []),
    ...(params.exclude
      ? [
          {
            label: `Leave out ${endings(params.exclude)}`,
            href: href({ exclude: undefined, page: undefined }),
          },
        ]
      : []),
    ...(params.generic === '1'
      ? [{ label: 'Generic endings', href: href({ generic: undefined, page: undefined }) }]
      : []),
  ];
  const error = !valid ? 'invalid' : params.error;
  return (
    <FillPage>
      <PageHeader
        title="Emails"
        description="Every email found, across all lists. Search and filter, then export exactly what you see."
        actions={
          <ExportDialog
            params={pickFilter(params)}
            keep={{ sort: params.sort, order: params.order, limit: params.limit }}
            categories={categories}
            lists={lists}
          />
        }
      />
      {error && (
        <Alert tone="danger" className="mb-4 shrink-0">
          {ERRORS[error] ?? ERRORS.failed}
        </Alert>
      )}
      <Card className={FILL_CARD}>
        <FilterBar
          action={PATH}
          q={params.q}
          placeholder="Search by email, name or website"
          hidden={{ sort: params.sort, order: params.order }}
          filtered={filtered}
          clearHref={href({
            ...Object.fromEntries(FILTERS.map((k) => [k, undefined])),
            tz: undefined,
            page: undefined,
          })}
        >
          <EmailsFilters params={params} categories={categories} lists={lists} />
        </FilterBar>
        <FilterChips chips={chips} />
        {rows.length ? (
          <AllEmailsTable
            rows={rows}
            sort={params.sort}
            order={params.order === 'desc' ? 'desc' : 'asc'}
            sortHref={(field, order) => href({ sort: field, order, page: undefined })}
          />
        ) : (
          <EmptyState
            className="min-h-0 flex-1"
            icon={Mail}
            title="No emails found"
            description={
              filtered
                ? 'Try other filters or another search.'
                : 'Upload and scrape a list to see its emails here.'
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
              pageSize={pageSizeProps('emails', PATH, params, limit)}
            />
          </div>
        )}
      </Card>
    </FillPage>
  );
}
