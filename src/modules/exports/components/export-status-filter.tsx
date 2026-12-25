'use client';

import { cn } from 'cn';
import { Check, History } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { Disclosure, keepOnScreen } from '@/components/ui/disclosure';
import { EXPORT_STATUS_OPTIONS } from './export-params';

/**
 * Whether an email was in an earlier download: any (the default), not yet, or already. An icon in the filter bar
 * with a short menu; the choice travels in a hidden input and applies at once.
 */
export function ExportStatusFilter({ value = '' }: { value?: string }) {
  const [chosen, setChosen] = useState(value);
  const hidden = useRef<HTMLInputElement>(null);
  const changed = useRef(false);

  // Clear and back/forward bring the URL's choice.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setChosen(value);
  }

  useEffect(() => {
    if (!changed.current) return;
    changed.current = false;
    hidden.current?.form?.requestSubmit();
  }, [chosen]);

  const label = EXPORT_STATUS_OPTIONS.find((o) => o.value === chosen)?.label ?? 'Any export status';

  return (
    <>
      <input ref={hidden} type="hidden" name="exported" value={chosen} />
      <Disclosure
        className="relative"
        onToggle={keepOnScreen}
        summaryLabel={`Export status: ${label}`}
        tip={chosen ? label : 'Export status'}
        summaryClassName={cn(
          buttonVariants({ variant: 'outline', size: 'icon' }),
          'cursor-pointer list-none [&::-webkit-details-marker]:hidden',
          chosen && 'border-primary bg-info-soft text-primary',
        )}
        summary={<History aria-hidden />}
      >
        <div className="absolute left-0 z-30 mt-2 grid w-52 gap-0.5 rounded-lg border bg-surface-raised p-1 shadow-md motion-safe:animate-scale-in">
          {EXPORT_STATUS_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={o.value === chosen}
              onClick={() => {
                changed.current = o.value !== chosen;
                setChosen(o.value);
              }}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              {o.label}
              {o.value === chosen && <Check aria-hidden className="size-4 text-primary" />}
            </button>
          ))}
        </div>
      </Disclosure>
    </>
  );
}
