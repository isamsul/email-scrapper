import { siteConfig } from '@/config/site';
import { Logo } from './logo';

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-3">
          <Logo withText={false} />
          <p>
            © {siteConfig.organization}. {siteConfig.name} respects robots.txt and crawl delays.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex gap-4">
            <li>
              <a href="#features" className="hover:text-foreground">
                Features
              </a>
            </li>
            <li>
              <a href="/login" className="hover:text-foreground">
                Sign in
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
