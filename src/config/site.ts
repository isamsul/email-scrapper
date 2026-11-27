/** Public facts about the site, for metadata, JSON-LD and the header/footer. */
export const siteConfig = {
  name: 'XB Email Scraper',
  shortName: 'XB Scraper',
  description:
    'Upload website lists as CSV, crawl every site politely (robots.txt respected) and export the business emails found, named and de-duplicated.',
  url: process.env.APP_URL ?? 'http://localhost:3000',
  locale: 'en_US',
  organization: 'Xubitar',
} as const;

export const absoluteUrl = (path = '/') => new URL(path, siteConfig.url).toString();
