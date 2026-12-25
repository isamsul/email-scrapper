import { cn } from 'cn';
import type { ComponentProps } from 'react';

export const inputClass = cn(
  'flex h-9 w-full min-w-0 rounded-md border border-input bg-surface px-3 py-1 text-sm text-foreground shadow-xs',
  'transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground',
  'hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none',
  'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
  'aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/25',
  'file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium',
);

/*
 * Chrome draws a date field as one inner box holding the text and then the calendar button. In a flex field that box
 * is only as wide as its text, which leaves the button in the middle: a grid stretches it, so the button ends up right.
 */
const dateClass = 'grid items-center [&::-webkit-calendar-picker-indicator]:cursor-pointer';

/** A single-line text input. Pair it with <FormField> for its label, hint and error. */
export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  const isDate = type === 'date' || type === 'datetime-local';
  return <input type={type} className={cn(inputClass, isDate && dateClass, className)} {...props} />;
}

/** A multi-line text input. */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(inputClass, 'min-h-20 py-2', className)} {...props} />;
}
