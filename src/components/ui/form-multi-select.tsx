'use client';

import { useEffect, useRef, useState } from 'react';
import { MultiCombobox } from './multi-combobox';
import type { SelectOption } from './select';

const SUBMIT_DELAY_MS = 250;

interface FormMultiSelectProps {
  id: string;
  name: string;
  options: SelectOption<string>[];
  /** The chosen values, comma-separated (how they travel in the URL). */
  defaultValue?: string;
  placeholder: string;
  noun: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
}

const split = (csv: string | undefined) => (csv ? csv.split(',').filter(Boolean) : []);

/**
 * MultiCombobox inside a plain <form>: the chosen values travel comma-separated in a hidden input, and the form
 * is submitted shortly after the last change (so several quick picks make one request). When the server sends
 * another `defaultValue` (Clear, back/forward) the shown choice follows it.
 */
export function FormMultiSelect({ name, defaultValue, ...rest }: FormMultiSelectProps) {
  const [values, setValues] = useState(() => split(defaultValue));
  const hidden = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSent = useRef(defaultValue ?? '');

  useEffect(() => {
    if ((defaultValue ?? '') !== lastSent.current) {
      lastSent.current = defaultValue ?? '';
      setValues(split(defaultValue));
    }
  }, [defaultValue]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next: string[]) => {
    setValues(next);
    lastSent.current = next.join(',');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => hidden.current?.form?.requestSubmit(), SUBMIT_DELAY_MS);
  };

  return (
    <>
      <input ref={hidden} type="hidden" name={name} value={values.join(',')} />
      <MultiCombobox {...rest} values={values} onValuesChange={change} />
    </>
  );
}
