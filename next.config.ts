import type { NextConfig } from 'next';

const root = import.meta.dirname;

/**
 * Static security headers. The CSP and HSTS depend on the deployment (https or not, read at runtime), so
 * src/proxy.ts sets them (src/server/security/headers.ts).
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  output: 'standalone',
  turbopack: { root },
  poweredByHeader: false,
  reactStrictMode: true,
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  serverExternalPackages: ['@node-rs/argon2', 'pg', 'pino', 'playwright', 'cheerio', 'undici'],
  experimental: {
    authInterrupts: true,
    serverActions: { bodySizeLimit: '25mb' },
    proxyClientMaxBodySize: '25mb', // proxy.ts buffers request bodies; the default 10 MB silently truncates uploads
    optimizePackageImports: ['lucide-react'],
  },
  images: { formats: ['image/avif', 'image/webp'] },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
