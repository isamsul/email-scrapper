import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function Forbidden() {
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center p-6">
      <EmptyState
        icon={ShieldAlert}
        title="Admins only"
        description="Your account does not have access to this page."
        action={
          <Link href="/dashboard" className={buttonVariants({ variant: 'outline' })}>
            Back to the dashboard
          </Link>
        }
      />
    </main>
  );
}
