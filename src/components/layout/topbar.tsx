import { Menu } from 'lucide-react';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Logo } from './logo';
import { NavList } from './sidebar';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';

/** The dashboard's top bar; on small screens it also holds the navigation (a <details> drawer). */
export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-2 lg:invisible">
        <details className="relative lg:hidden">
          <summary
            aria-label="Open navigation"
            className="flex size-9 cursor-pointer list-none items-center justify-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
          >
            <Menu aria-hidden className="size-5" />
          </summary>
          <nav
            aria-label="Dashboard"
            className="absolute left-0 z-40 mt-2 w-64 rounded-lg border bg-surface-raised p-2 shadow-lg motion-safe:animate-scale-in"
          >
            <NavList />
          </nav>
        </details>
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
    </header>
  );
}
