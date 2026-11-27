import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { AuthBoundary } from '@/components/layout/auth-boundary';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { ToastProvider } from '@/providers/toast-provider';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The signed-in area. The sidebar and top bar are in the static shell; the page streams in behind it. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <div className="grid min-h-dvh lg:grid-cols-[15rem_1fr]">
        <Sidebar />
        <div className="flex min-w-0 flex-col">
          <Topbar />
          <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
            <Suspense fallback={<PageSkeleton />}>
              <AuthBoundary>{children}</AuthBoundary>
            </Suspense>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
