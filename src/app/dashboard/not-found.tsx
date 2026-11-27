import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function DashboardNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Not found"
      description="This list, job or page does not exist (it may have been deleted)."
      action={
        <Link href="/dashboard/lists" className={buttonVariants({ variant: 'outline' })}>
          All lists
        </Link>
      }
    />
  );
}
