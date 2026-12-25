import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email('Enter a valid email address.').trim().toLowerCase().max(254),
  password: z.string().min(1, 'Enter your password.').max(128),
  callbackUrl: z.string().max(500).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

/**
 * Only same-site paths are followed after sign-in (no open redirect). The URL parser is the judge: browsers drop
 * tabs and newlines inside a URL, so `/\t/evil.com` is a different site even though it starts with a slash.
 */
export function safeCallbackUrl(raw: string | undefined | null): string {
  if (!raw || !raw.startsWith('/')) return '/dashboard';
  try {
    const base = 'http://callback.invalid';
    const url = new URL(raw, base);
    const target = url.pathname + url.search;
    // The result is checked too: `/.//evil.com` normalizes to `//evil.com`, which a browser reads as another site.
    if (url.origin !== base || target.startsWith('//') || /[\\\t\r\n]/.test(raw)) return '/dashboard';
    return target;
  } catch {
    return '/dashboard';
  }
}
