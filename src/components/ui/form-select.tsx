'use client';

import { useEffect, useRef, useState } from 'react';
import { Select, type SelectOption } from './select';

interface FormSelectProps {
  id: string;
  name: string;
  options: SelectOption<string>[];
  defaultValue?: string;
  disabled?: boolean;
  className?: string;
  /** Submits the surrounding form as soon as the user picks another option (instant filters). */
  autoSubmit?: boolean;
}

/**
 * The custom Select inside a plain <form>: the choice travels in a hidden input named `name`, so a GET
 * filter form (or a download form) keeps working with Server Components. Pair it with a <label htmlFor={id}>.
 * When the server sends another `defaultValue` (Clear, back/forward), the shown choice follows it.
 */
export function FormSelect({
  id,
  name,
  options,
  defaultValue,
  disabled,
  className,
  autoSubmit,
}: FormSelectProps) {
  const [value, setValue] = useState(defaultValue ?? options.find((o) => !o.disabled)?.value ?? '');
  const hidden = useRef<HTMLInputElement>(null);
  const changedByUser = useRef(false);
  const lastChosen = useRef(defaultValue);

  // The server sent another default (Clear, back/forward) that is not the user's own latest pick: follow it.
  useEffect(() => {
    if (defaultValue !== undefined && defaultValue !== lastChosen.current) {
      lastChosen.current = defaultValue;
      setValue(defaultValue);
    }
  }, [defaultValue]);

  useEffect(() => {
    if (!changedByUser.current) return;
    changedByUser.current = false;
    if (autoSubmit) hidden.current?.form?.requestSubmit();
  }, [value, autoSubmit]);

  return (
    <>
      <input ref={hidden} type="hidden" name={name} value={value} disabled={disabled} />
      <Select
        id={id}
        value={value}
        onValueChange={(v) => {
          changedByUser.current = v !== value;
          lastChosen.current = v;
          setValue(v);
        }}
        options={options}
        disabled={disabled}
        className={className}
      />
    </>
  );
}
