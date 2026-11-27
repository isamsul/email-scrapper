import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { LoginForm } from '@/modules/auth/components/login-form';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to upload website lists, follow scrape jobs and export emails.',
  alternates: { canonical: '/login' },
};

function FormSkeleton() {
  return (
    <div className="grid gap-4" aria-label="Loading the sign-in form" role="status">
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
      <Skeleton className="mt-2 h-9" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <section
      aria-labelledby="login-title"
      className="w-full max-w-sm rounded-2xl border bg-surface p-6 shadow-sm sm:p-8"
    >
      <h1 id="login-title" className="text-xl font-semibold tracking-tight">
        Sign in
      </h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">Accounts are created by an administrator.</p>
      <Suspense fallback={<FormSkeleton />}>
        <LoginForm />
      </Suspense>
    </section>
  );
}
