'use client';

import type { Control } from 'react-hook-form';
import { CardContent } from '@/components/ui/card';
import type { ScraperSettingsForm } from '../config.schema';
import { NumberField, SwitchField } from './config-fields';

interface SectionProps {
  control: Control<ScraperSettingsForm>;
  disabled: boolean;
}

export function CrawlSection({ control, disabled }: SectionProps) {
  return (
    <CardContent className="grid gap-5 sm:grid-cols-2">
      <SwitchField
        control={control}
        name="quick"
        label="Quick mode"
        hint="Caps every site at 150 pages, 30 browser pages and 10 minutes, whatever is set below."
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="maxPages"
        label="Max pages"
        hint="Plain HTTP pages per site; 0 = no cap (the time budget limits)."
        min={0}
        step={50}
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="browserPages"
        label="Browser pages"
        hint="Headless-browser pages per site, used for JavaScript sites or when HTTP found no emails."
        min={0}
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="maxDepth"
        label="Max depth"
        hint="Clicks from the home page; 0 = unlimited."
        min={0}
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="budgetMinutes"
        label="Time budget"
        hint="Soft limit per site; partial results are kept and can be continued."
        min={1}
        unit="min"
        disabled={disabled}
      />
    </CardContent>
  );
}

export function ConcurrencySection({ control, disabled }: SectionProps) {
  return (
    <CardContent className="grid gap-5 sm:grid-cols-2">
      <NumberField
        control={control}
        name="concurrency"
        label="Sites in parallel"
        hint="Websites of one list crawled at the same time (up to 12)."
        min={1}
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="pageConcurrency"
        label="Requests per site"
        hint="Parallel page requests within one website (up to 6)."
        min={1}
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="hostConcurrency"
        label="Requests per server"
        hint="Across all sites, to one server (many sites can share a host)."
        min={1}
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="browserPool"
        label="Browser pages at once"
        hint="Chromium pages open at the same time, each ~100 MB (up to 3)."
        min={1}
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="parallelLists"
        label="Lists in parallel"
        hint="1 = one list after another, as the command-line scraper does (up to 2)."
        min={1}
        disabled={disabled}
      />
    </CardContent>
  );
}

export function CacheSection({ control, disabled }: SectionProps) {
  return (
    <CardContent className="grid gap-5 sm:grid-cols-2">
      <NumberField
        control={control}
        name="revalidateDays"
        label="Revalidate after"
        hint="Stored pages older than this are asked about again (a 304 costs almost nothing)."
        min={0}
        unit="days"
        disabled={disabled}
      />
      <NumberField
        control={control}
        name="pageTtlDays"
        label="Keep cached pages"
        hint="Older pages are deleted nightly; results are never deleted. 0 = keep forever."
        min={0}
        unit="days"
        disabled={disabled}
      />
      <SwitchField
        control={control}
        name="checkMx"
        label="MX check"
        hint="Drop emails whose domain cannot receive mail (DNS lookup when the output is built)."
        disabled={disabled}
      />
      <SwitchField
        control={control}
        name="ignoreRobotDisallow"
        label="Ignore robots.txt Disallow rules"
        hint="Off by default: robots.txt is respected. When on, new jobs crawl pages robots.txt disallows, and “Retry failed” also retries robots-disallowed sites. A robots.txt answering 5xx still keeps a site out and Crawl-delay still applies. Use only for sites you have the right to crawl."
        disabled={disabled}
      />
    </CardContent>
  );
}
