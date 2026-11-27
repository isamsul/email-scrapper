import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { getCategories } from '@/modules/categories/categories.queries';
import { UploadForm } from '@/modules/lists/components/upload-form';

export const metadata: Metadata = { title: 'Upload lists' };

export default async function UploadPage() {
  const { data: categories } = await getCategories();
  return (
    <>
      <PageHeader
        title="Upload lists"
        description="Each CSV file becomes one list. Files are scraped one after another, as the command-line scraper does."
      />
      <Card>
        <CardContent className="py-6">
          <UploadForm categories={categories} />
        </CardContent>
      </Card>
    </>
  );
}
