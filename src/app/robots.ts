import type { MetadataRoute } from 'next';

/** A private admin tool: nothing is for search engines. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', disallow: '/' }] };
}
