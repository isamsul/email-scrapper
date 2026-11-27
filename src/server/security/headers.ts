/**
 * Response security headers that depend on the deployment (APP_URL at runtime), set by proxy.ts on every page
 * and API response. The CSP has no nonce on purpose: a per-request nonce makes every page dynamic and gives up
 * the prerendered static shell (architecture.md, ADR-007). Inline scripts are Next.js's own hydration payloads.
 */
const isDev = process.env.NODE_ENV !== 'production';
const https = (process.env.APP_URL ?? '').startsWith('https://');

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(https ? ['upgrade-insecure-requests'] : []),
].join('; ');

export function applySecurityHeaders(headers: Headers): void {
  headers.set('Content-Security-Policy', csp);
  if (https) headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
}
