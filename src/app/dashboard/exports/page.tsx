import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { flatParams, type SearchParams } from '@/lib/search-params';
import { getCategories } from '@/modules/categories/categories.queries';
import { ExportForm } from '@/modules/exports/components/export-form';

export const metadata: Metadata = { title: 'Export' };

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
      <Card>
        <CardContent className="py-6">
          <ExportForm categories={categories} lists={lists} />
        </CardContent>
      </Card>
    </>
  );
}
