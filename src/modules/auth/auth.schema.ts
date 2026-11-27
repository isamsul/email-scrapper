import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email('Enter a valid email address.').trim().toLowerCase().max(254),
  password: z.string().min(1, 'Enter your password.').max(128),
  callbackUrl: z.string().max(500).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Only same-site paths are followed after sign-in (no open redirect). */
export function safeCallbackUrl(raw: string | undefined | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/dashboard';
  return raw;
}
