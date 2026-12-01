'use client';

import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { describedBy, FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

interface NumberFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  hint: string;
  min: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
}

/** A number setting: its label (with the current value) above a number input. */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  min,
  step = 1,
  unit,
  disabled,
}: NumberFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = Number(field.value ?? 0);
        return (
          <FormField
            id={name}
            label={unit ? `${label} (${unit})` : label}
            hint={hint}
            error={fieldState.error?.message}
          >
            <Input
              id={name}
              type="number"
              inputMode="numeric"
              min={min}
              step={step}
              value={value}
              disabled={disabled}
              onChange={(e) => field.onChange(e.target.value === '' ? '' : Number(e.target.value))}
              onBlur={field.onBlur}
              aria-invalid={!!fieldState.error}
              aria-describedby={describedBy(name, hint, fieldState.error)}
              className="tabular"
            />
          </FormField>
        );
      }}
    />
  );
}

interface SwitchFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  hint: string;
  disabled?: boolean;
}

export function SwitchField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  disabled,
}: SwitchFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-start justify-between gap-4 rounded-lg border p-3 sm:col-span-2">
          <div className="grid gap-1">
            <label htmlFor={name} className="text-sm font-medium">
              {label}
            </label>
            <p id={`${name}-hint`} className="text-xs text-muted-foreground">
              {hint}
            </p>
          </div>
          <Switch
            id={name}
            checked={!!field.value}
            onCheckedChange={field.onChange}
            disabled={disabled}
            aria-describedby={`${name}-hint`}
          />
        </div>
      )}
    />
  );
}
