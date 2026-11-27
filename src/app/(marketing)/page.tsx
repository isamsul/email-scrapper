import { FileUp, Gauge, ListChecks, ShieldCheck, Sparkles, Workflow } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { JsonLd } from '@/components/seo/json-ld';
import { absoluteUrl, siteConfig } from '@/config/site';
import hero from '../../../public/hero.webp';

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.name}: business emails from your website lists` },
  description: siteConfig.description,
  alternates: { canonical: '/' },
  openGraph: { title: siteConfig.name, description: siteConfig.description, url: '/' },
};

const FEATURES = [
  {
    icon: FileUp,
    title: 'Upload many lists at once',
    text: 'Drop CSV files; the website column is found automatically and duplicates are removed.',
  },
  {
    icon: Workflow,
    title: 'A real job queue',
    text: 'Lists run one after another in the background, survive restarts and resume where they stopped.',
  },
  {
    icon: ShieldCheck,
    title: 'Polite crawling',
    text: 'robots.txt and crawl delays are always respected, per server request limits keep sites safe.',
  },
  {
    icon: Sparkles,
    title: 'Named, clean emails',
    text: 'Each address gets a person, department or business name, never a blank, and appears once.',
  },
  {
    icon: Gauge,
    title: 'Fast and frugal',
    text: 'Every page is fetched once and reused across lists; the whole stack runs in 2 GB of memory.',
  },
  {
    icon: ListChecks,
    title: 'Export your way',
    text: 'Download one list, a whole category de-duplicated, or only the domain endings you need.',
  },
];

const STEPS = [
  { n: '1', title: 'Upload', text: 'Choose a category and drop your CSV lists.' },
  {
    n: '2',
    title: 'Scrape',
    text: 'The worker crawls each site, HTTP first and a headless browser when needed.',
  },
  { n: '3', title: 'Export', text: 'Download name, email, website and link as CSV.' },
];

const jsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: siteConfig.organization,
    url: absoluteUrl('/'),
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: siteConfig.name, url: absoluteUrl('/') },
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: siteConfig.name,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description: siteConfig.description,
    url: absoluteUrl('/'),
  },
];

export default function LandingPage() {
  return (
    <>
      <JsonLd data={jsonLd} />
      <section
        aria-labelledby="hero-title"
        className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-24"
      >
        <div className="grid gap-6">
          <p className="w-fit rounded-full border bg-surface px-3 py-1 text-xs font-medium text-muted-foreground">
            Email discovery for B2B teams
          </p>
          <h1
            id="hero-title"
            className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl"
          >
            Turn website lists into named business emails.
          </h1>
          <p className="max-w-xl text-lg text-pretty text-muted-foreground">{siteConfig.description}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className={buttonVariants({ size: 'lg' })}>
              Sign in to start
            </Link>
            <a href="#how-it-works" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              How it works
            </a>
          </div>
        </div>
        <Image
          src={hero}
          alt="The dashboard: list statistics above a table of emails with their names and websites"
          priority
          unoptimized // already an 8.5 KB WebP at its display size: skipping the optimizer saves a round trip on the LCP
          sizes="(min-width: 1024px) 560px, 100vw"
          className="h-auto w-full rounded-2xl border shadow-lg"
        />
      </section>

      <section id="features" aria-labelledby="features-title" className="border-y bg-surface py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="features-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Built for lists of thousands of sites
          </h2>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li
                key={f.title}
                className="rounded-xl border bg-background p-5 transition-shadow duration-200 hover:shadow-md"
              >
                <f.icon aria-hidden className="size-5 text-primary" />
                <h3 className="mt-3 font-medium">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="how-title" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 id="how-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          How it works
        </h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="grid gap-2">
              <span
                aria-hidden
                className="flex size-9 items-center justify-center rounded-full bg-info-soft font-semibold text-primary"
              >
                {s.n}
              </span>
              <h3 className="font-medium">{s.title}</h3>
              <p className="text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
