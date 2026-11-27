import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';

/** The public header: logo, section links, theme switch and the sign-in link. Fully static. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="Home"
          className="rounded-md focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <a
            href="#features"
            className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
          >
            How it works
          </a>
          <ThemeToggle />
          <Link href="/login" className={buttonVariants({ size: 'sm' })}>
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
