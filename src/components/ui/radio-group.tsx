import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';

export interface RadioOption<V extends string> {
  value: V;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

interface RadioGroupProps<V extends string> extends Omit<
  ComponentProps<'input'>,
  'type' | 'value' | 'onChange'
> {
  legend: ReactNode;
  name: string;
  options: RadioOption<V>[];
  value: V;
  onValueChange: (value: V) => void;
  error?: string;
}

/** Native radio buttons in a fieldset: arrow keys move between them, as browsers do. */
export function RadioGroup<V extends string>({
  legend,
  name,
  options,
  value,
  onValueChange,
  error,
  className,
  ...props
}: RadioGroupProps<V>) {
  return (
    <fieldset className={cn('grid gap-2', className)} aria-invalid={!!error || undefined}>
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors duration-150 hover:bg-muted',
            'has-checked:border-primary has-checked:bg-info-soft has-focus-visible:outline-2 has-focus-visible:outline-ring has-disabled:cursor-not-allowed has-disabled:opacity-50',
          )}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            disabled={o.disabled}
            onChange={() => onValueChange(o.value)}
            className="mt-0.5 size-4 accent-primary focus-visible:outline-none"
            {...props}
          />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">{o.label}</span>
            {o.description && <span className="text-xs text-muted-foreground">{o.description}</span>}
          </span>
        </label>
      ))}
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
