import type { FieldErrors } from '@/server/errors/app-error';

/** What every Server Action returns to its form: never a thrown error, never internal details. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: { code: string; message: string; fieldErrors?: FieldErrors } };

export const initialActionState = null;
