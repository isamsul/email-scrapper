/**
 * The client's address behind the reverse proxy: the LAST hop of x-forwarded-for, the one the proxy (Nginx,
 * `$proxy_add_x_forwarded_for`) appended itself. Earlier hops are supplied by the client and can be forged, so
 * they are never used for rate limits or audit. The web port is bound to 127.0.0.1 in Docker, so only the proxy
 * can reach it.
 */
export function clientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',').at(-1)?.trim() || 'unknown';
  return headers.get('x-real-ip') ?? 'unknown';
}
