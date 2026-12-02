import 'server-only';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/** A store that counts hits per key in a fixed window. Swap for a shared store when running several web instances. */
export interface RateLimiter {
  hit(key: string): RateLimitResult;
  reset(key: string): void;
}

/**
 * Sliding-window limiter in memory (one web process; see ARCHITECTURE.md ADR-006). Old entries are swept
 * every minute so memory stays bounded.
 */
export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>();
  const sweep = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, ts] of hits) if ((ts.at(-1) ?? 0) < cutoff) hits.delete(k);
  }, 60_000);
  sweep.unref?.();
  return {
    hit(key) {
      const now = Date.now();
      const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
      recent.push(now);
      hits.set(key, recent);
      const allowed = recent.length <= limit;
      const oldest = recent[0] ?? now;
      return {
        allowed,
        remaining: Math.max(0, limit - recent.length),
        retryAfterSec: allowed ? 0 : Math.ceil((oldest + windowMs - now) / 1000),
      };
    },
    reset(key) {
      hits.delete(key);
    },
  };
}

const globalLimiters = globalThis as unknown as { loginLimiter?: RateLimiter; accountLimiter?: RateLimiter };

/** 5 failed sign-ins per 15 minutes per IP + email. */
export const loginLimiter: RateLimiter = (globalLimiters.loginLimiter ??= createRateLimiter(5, 15 * 60_000));

/** 20 sign-in attempts per 15 minutes per email, whatever the address (guards against spraying from many IPs). */
export const accountLimiter: RateLimiter = (globalLimiters.accountLimiter ??= createRateLimiter(
  20,
  15 * 60_000,
));
