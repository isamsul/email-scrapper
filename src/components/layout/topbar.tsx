import { Menu } from 'lucide-react';
import { Suspense } from 'react';
import { Disclosure } from '@/components/ui/disclosure';
import { Skeleton } from '@/components/ui/skeleton';
import { Logo } from './logo';
import { NavList } from './sidebar';
import { ThemeToggle } from './theme-toggle';
import { TopProgressBar } from './top-progress-bar';
import { UserMenu } from './user-menu';

/** The dashboard's top bar; on small screens it also holds the navigation (a <details> drawer). */
export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-2 lg:invisible">
        <Disclosure
          className="relative lg:hidden"
          summaryLabel="Open navigation"
          summaryClassName="flex size-9 cursor-pointer list-none items-center justify-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
          summary={<Menu aria-hidden className="size-5" />}
        >
          <nav
            aria-label="Dashboard"
            className="absolute left-0 z-40 mt-2 w-64 rounded-lg border bg-surface-raised p-2 shadow-lg motion-safe:animate-scale-in"
          >
            <NavList />
          </nav>
        </Disclosure>
        <span className="lg:hidden">
          <Logo />
        </span>
      </div>
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <Suspense fallback={<Skeleton className="size-8 rounded-full" />}>
          <UserMenu />
        </Suspense>
      </div>
      <TopProgressBar />
    </header>
  );
}
