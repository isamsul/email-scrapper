'use client';

import { AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

/** The error boundary of every page: a safe message (never the error itself) and a retry. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-[50dvh] items-center justify-center p-6">
      <EmptyState
        icon={AlertTriangle}
        title="Something went wrong"
        description={`The page could not be loaded. Try again; if it keeps failing, give the administrator this reference: ${error.digest ?? 'n/a'}.`}
        action={<Button onClick={reset}>Try again</Button>}
      />
    </div>
  );
}
