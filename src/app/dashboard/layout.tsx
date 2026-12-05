import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { NavigationProgressProvider } from '@/providers/navigation-progress-provider';
import { ToastProvider } from '@/providers/toast-provider';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The signed-in area. The sidebar and top bar are in the static shell; the page streams in behind it. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <NavigationProgressProvider>
        <div className="grid min-h-dvh lg:grid-cols-[15rem_1fr]">
          <Sidebar />
          <div className="flex min-w-0 flex-col">
            <Topbar />
            <main id="main" className="mx-auto w-full max-w-7xl min-w-0 flex-1 p-3 sm:p-4">
              {children}
            </main>
          </div>
        </div>
      </NavigationProgressProvider>
    </ToastProvider>
  );
}
