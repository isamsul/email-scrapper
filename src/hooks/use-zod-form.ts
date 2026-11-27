'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type FieldValues, type Path, type UseFormProps, type UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import type { ActionResult } from '@/server/actions/result';

/** react-hook-form wired to a shared Zod schema (the same one the Server Action and the API route use). */
export function useZodForm<S extends z.ZodType<FieldValues, FieldValues>>(
  schema: S,
  options?: Omit<UseFormProps<z.input<S>, unknown, z.output<S>>, 'resolver'>,
): UseFormReturn<z.input<S>, unknown, z.output<S>> {
  return useForm<z.input<S>, unknown, z.output<S>>({
    mode: 'onTouched',
    ...options,
    resolver: zodResolver(schema),
  });
}

/**
 * Shows a failed ActionResult on the form: field errors on their fields, the rest as the form-level error.
 * Returns true when the result was a success.
 */
export function applyActionResult<T extends FieldValues, R>(
  form: UseFormReturn<T, unknown, FieldValues>,
  result: ActionResult<R>,
): result is Extract<ActionResult<R>, { ok: true }> {
  if (result.ok) return true;
  const fields = result.error.fieldErrors ?? {};
  let placed = false;
  for (const [name, messages] of Object.entries(fields)) {
    if (name === '_form' || !messages[0]) continue;
    form.setError(name as Path<T>, { type: 'server', message: messages[0] });
    placed = true;
  }
  form.setError('root.server', {
    type: 'server',
    message: placed ? 'Check the highlighted fields.' : result.error.message,
  });
  return false;
}
