'use client';

import type { Control } from 'react-hook-form';
import { CardContent } from '@/components/ui/card';
import type { ScraperSettingsForm } from '../config.schema';
import { SliderField, SwitchField } from './config-fields';

interface SectionProps {
  control: Control<ScraperSettingsForm>;
  disabled: boolean;
}

export function CrawlSection({ control, disabled }: SectionProps) {
  return (
    <CardContent className="grid gap-5">
      <SwitchField
        control={control}
        name="quick"
        label="Quick mode"
        hint="Caps every site at 150 pages, 30 browser pages and 10 minutes, whatever is set below."
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="maxPages"
        label="Max pages"
        hint="Plain HTTP pages per site; 0 = no cap (the time budget limits)."
        min={0}
        max={5000}
        step={50}
        zeroLabel="unlimited"
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="browserPages"
        label="Browser pages"
        hint="Headless-browser pages per site, used for JavaScript sites or when HTTP found no emails."
        min={0}
        max={200}
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="maxDepth"
        label="Max depth"
        hint="Clicks from the home page; 0 = unlimited."
        min={0}
        max={10}
        zeroLabel="unlimited"
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="budgetMinutes"
        label="Time budget"
        hint="Soft limit per site; partial results are kept and can be continued."
        min={1}
        max={120}
        unit="min"
        disabled={disabled}
      />
    </CardContent>
  );
}

export function ConcurrencySection({ control, disabled }: SectionProps) {
  return (
    <CardContent className="grid gap-5">
      <SliderField
        control={control}
        name="concurrency"
        label="Sites in parallel"
        hint="Websites of one list crawled at the same time."
        min={1}
        max={32}
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="pageConcurrency"
        label="Requests per site"
        hint="Parallel page requests within one website."
        min={1}
        max={10}
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="hostConcurrency"
        label="Requests per server"
        hint="Across all sites, to one server (many sites can share a host)."
        min={1}
        max={10}
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="browserPool"
        label="Browser pages at once"
        hint="Chromium pages open at the same time (each takes ~100 MB)."
        min={1}
        max={8}
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="parallelLists"
        label="Lists in parallel"
        hint="1 = one list after another, as the command-line scraper does."
        min={1}
        max={4}
        disabled={disabled}
      />
    </CardContent>
  );
}

export function CacheSection({ control, disabled }: SectionProps) {
  return (
    <CardContent className="grid gap-5">
      <SliderField
        control={control}
        name="revalidateDays"
        label="Revalidate after"
        hint="Stored pages older than this are asked about again (a 304 costs almost nothing)."
        min={0}
        max={180}
        unit="days"
        disabled={disabled}
      />
      <SliderField
        control={control}
        name="pageTtlDays"
        label="Keep cached pages"
        hint="Older pages are deleted nightly; results are never deleted. 0 = keep forever."
        min={0}
        max={365}
        unit="days"
        zeroLabel="forever"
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
