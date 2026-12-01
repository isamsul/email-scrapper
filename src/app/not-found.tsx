import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center p-6">
      <EmptyState
        icon={SearchX}
        title="Page not found"
        description="The page you are looking for does not exist or was moved."
        action={
          <Link href="/dashboard" className={buttonVariants({ variant: 'outline' })}>
            Go home
          </Link>
        }
      />
    </main>
  );
}
