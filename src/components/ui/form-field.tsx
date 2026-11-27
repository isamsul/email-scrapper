import { cn } from 'cn';
import type { ReactNode } from 'react';
import { Label } from './label';

interface FormFieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * A labelled form control with its hint and error. The control must use `id`, and should set
 * `aria-describedby={describedBy(id, hint, error)}` and `aria-invalid={!!error}`.
 */
export function FormField({ id, label, hint, error, required, className, children }: FormFieldProps) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden className="ml-0.5 text-destructive">
            *
          </span>
        )}
      </Label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-medium text-destructive motion-safe:animate-fade-in"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export const describedBy = (id: string, hint?: unknown, error?: unknown): string | undefined =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;
