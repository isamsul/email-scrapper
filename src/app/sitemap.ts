import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/config/site';

/** The public pages only; the dashboard is private and disallowed in robots.txt. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl('/'), changeFrequency: 'monthly', priority: 1 },
    { url: absoluteUrl('/login'), changeFrequency: 'yearly', priority: 0.3 },
  ];
}
