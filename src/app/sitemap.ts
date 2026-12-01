import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/config/site';

/** The public page only; the dashboard is private and disallowed in robots.txt. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: absoluteUrl('/login'), changeFrequency: 'yearly', priority: 0.3 }];
}
