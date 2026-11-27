'use client';

import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { describedBy, FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { RangeSlider } from '@/components/ui/range-slider';
import { Switch } from '@/components/ui/switch';

interface SliderFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  hint: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  zeroLabel?: string;
  disabled?: boolean;
}

/** A number setting as a slider plus an exact number input, both bound to one form field. */
export function SliderField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  min,
  max,
  step = 1,
  unit,
  zeroLabel,
  disabled,
}: SliderFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = Number(field.value ?? 0);
        const shown =
          value === 0 && zeroLabel ? zeroLabel : `${value.toLocaleString()}${unit ? ` ${unit}` : ''}`;
        return (
          <FormField id={name} label={`${label}: ${shown}`} hint={hint} error={fieldState.error?.message}>
            <div className="flex items-center gap-3">
              <RangeSlider
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={Math.min(value, max)}
                disabled={disabled}
                onChange={(e) => field.onChange(Number(e.target.value))}
                onBlur={field.onBlur}
              />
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
                className="w-24 shrink-0 tabular"
              />
            </div>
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
        <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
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
