import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { flatParams, type SearchParams } from '@/lib/search-params';
import { getCategories } from '@/modules/categories/categories.queries';
import { ExportForm } from '@/modules/exports/components/export-form';

export const metadata: Metadata = { title: 'Export' };

const ERRORS: Record<string, string> = {
  empty: 'That category has no lists to export yet.',
  invalid: 'The domain endings are not valid. Use comma-separated endings such as .au, .nz.',
  failed: 'The export could not be created. Try again.',
};

export default async function ExportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = flatParams(await searchParams);
  const { data: categories } = await getCategories();
  const lists = /^\d+(,\d+)*$/.test(sp.lists ?? '') ? sp.lists : undefined;
  return (
    <>
      <PageHeader
        title="Export"
        description="Download name, email, website and link as CSV, streamed straight from the database."
      />
      {sp.error && (
        <Alert tone="danger" className="mb-4">
          {ERRORS[sp.error] ?? ERRORS.failed}
        </Alert>
      )}
      <Card>
        <CardContent className="py-6">
          <ExportForm categories={categories} lists={lists} />
        </CardContent>
      </Card>
    </>
  );
}
