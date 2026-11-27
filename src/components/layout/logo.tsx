import { cn } from 'cn';
import { siteConfig } from '@/config/site';

/** The mark (an envelope inside a crawl ring) and the wordmark. */
export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <svg viewBox="0 0 32 32" aria-hidden className="size-7 shrink-0">
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path
          d="M8 11.5h16v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 8 21.5z"
          className="fill-primary-foreground/95"
        />
        <path
          d="m8.5 12 7.5 6 7.5-6"
          fill="none"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-primary"
        />
      </svg>
      {withText && <span>{siteConfig.shortName}</span>}
    </span>
  );
}
