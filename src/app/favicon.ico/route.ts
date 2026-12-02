/**
 * Some browsers and tools ask for /favicon.ico whatever the page's <link rel="icon"> says. The icon is `icon.svg`, so
 * send them there. The Location is relative so it works behind a proxy; the path is already public in `src/proxy.ts`.
 */
export function GET() {
  return new Response(null, {
    status: 308,
    headers: { location: '/icon.svg', 'cache-control': 'public, max-age=86400' },
  });
}
