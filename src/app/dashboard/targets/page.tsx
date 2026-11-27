import { Target } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

export const metadata: Metadata = { title: 'Target lists' };

export default function TargetsPage() {
  return (
    <>
      <PageHeader
        title="Target lists"
        description="Build website lists for a client brief from offline place data."
      />
      <Card>
        <EmptyState
          icon={Target}
          title="Coming soon"
          description="Describe the businesses and countries you want, and the app will build categorized website lists ready to scrape. Until then, upload lists you already have."
          action={
            <Link href="/dashboard/upload" className={buttonVariants({ variant: 'outline' })}>
              Upload lists
            </Link>
          }
        />
      </Card>
    </>
  );
}
