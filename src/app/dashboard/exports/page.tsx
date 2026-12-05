import { redirect } from 'next/navigation';
import { flatParams, hrefWith, type SearchParams } from '@/lib/search-params';

/** The export form became the emails page (the old link `?lists=…` and bookmarks keep working). */
export default async function ExportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  redirect(hrefWith('/dashboard/emails', flatParams(await searchParams), {}));
}
