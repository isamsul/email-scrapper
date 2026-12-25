'use client';

import { cn } from 'cn';
import { Loader2, Search, X } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePendingSignal } from '@/providers/navigation-progress-provider';
import { LinkPending } from './link-pending';

const DEBOUNCE_MS = 350;

interface FilterBarProps {
  action: string;
  q?: string;
  placeholder: string;
  hidden?: Record<string, string | undefined>;
  /** Filter controls. Those inside a <FormSelect autoSubmit> or <FormMultiSelect> apply the moment they change. */
  children?: ReactNode;
  /** Where "Clear" leads (the page without its filters); shown only while `filtered` is true. */
  clearHref?: string;
  filtered?: boolean;
}

/**
 * Search and filters as a GET form whose URL holds the state, so results stay server-rendered and shareable.
 * Nothing needs an Apply button: typing searches after a short pause, and the filter controls submit the form
 * themselves. Without JavaScript, Enter still submits it as a plain GET.
 */
export function FilterBar({ action, q, placeholder, hidden, children, clearHref, filtered }: FilterBarProps) {
  const id = useId();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSubmitted = useRef(q ?? '');
  const [text, setText] = useState(q ?? '');
  const [pending, start] = useTransition();
  usePendingSignal(pending);

  // The URL changed from outside (Clear, back/forward): show its search text.
  useEffect(() => {
    if ((q ?? '') !== lastSubmitted.current) {
      lastSubmitted.current = q ?? '';
      setText(q ?? '');
    }
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const submit = () => {
    clearTimeout(timer.current);
    if (!formRef.current) return;
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(formRef.current))
      if (typeof v === 'string' && v.trim()) params.set(k, v.trim());
    lastSubmitted.current = params.get('q') ?? '';
    const qs = params.toString();
    start(() => router.replace((qs ? `${action}?${qs}` : action) as Route, { scroll: false }));
  };

  return (
    <form
      ref={formRef}
      action={action}
      method="get"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex shrink-0 flex-wrap items-end gap-2 border-b px-5 py-3"
    >
      {Object.entries(hidden ?? {}).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
      <div className="relative min-w-36 flex-1 max-sm:basis-full">
        {pending ? (
          <Loader2
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground motion-safe:animate-spin"
          />
        ) : (
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
        )}
        <label htmlFor={id} className="sr-only">
          Search
        </label>
        <Input
          id={id}
          name="q"
          type="search"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            clearTimeout(timer.current);
            timer.current = setTimeout(submit, DEBOUNCE_MS);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="pl-9"
        />
      </div>
      {children}
      {/* Keeps Enter working as a plain form submit when JavaScript is off. */}
      <button type="submit" tabIndex={-1} aria-hidden className="sr-only">
        Search
      </button>
      {filtered && clearHref && (
        <Link
          href={clearHref as Route}
          title="Clear filters"
          className={cn(buttonVariants({ variant: 'ghost' }), 'sm:max-xl:px-2.5')}
        >
          <X aria-hidden /> <span className="sm:max-xl:sr-only">Clear</span>
          <LinkPending />
        </Link>
      )}
    </form>
  );
}
