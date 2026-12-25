'use client';

import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { useTimeZone } from '@/hooks/use-time-zone';
import { uploadDatesText } from '@/lib/date-range';

interface UploadDateFilterProps {
  from?: string;
  to?: string;
}

/**
 * The upload date in a popover of a filter form: from one day, up to an optional last day. The days are the user's
 * own, so the browser's time zone travels with them. Apply submits the form (the popover closes with the click).
 */
export function UploadDateFilter({ from, to }: UploadDateFilterProps) {
  const text = uploadDatesText({ uploadedFrom: from, uploadedTo: to });
  return (
    <Disclosure
      className="relative"
      onToggle={(e) => keepOnScreen(e.currentTarget)}
      summaryLabel={text ? `Upload date: ${text}` : 'Upload date'}
      summaryClassName={`${buttonVariants({ variant: 'outline' })} list-none [&::-webkit-details-marker]:hidden cursor-pointer`}
      summary={
        <>
          <CalendarDays aria-hidden /> {text ? `Uploaded ${text}` : 'Upload date'}
        </>
      }
    >
      {/* The fields start over when the URL's values change (Clear, back/forward). */}
      <Fields key={`${from}|${to}`} from={from} to={to} />
    </Disclosure>
  );
}

/** Moves the popover left when it would end past the window, wherever the filter bar wrapped its button to. */
function keepOnScreen(details: HTMLDetailsElement): void {
  const box = details.querySelector<HTMLElement>(':scope > div');
  if (!details.open || !box) return;
  const room = document.documentElement.clientWidth - 16 - details.getBoundingClientRect().left;
  box.style.left = `${Math.min(0, room - box.offsetWidth)}px`;
}

function Fields({ from: initialFrom = '', to: initialTo = '' }: UploadDateFilterProps) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const tz = useTimeZone();
  return (
    <div className="absolute left-0 z-30 mt-2 grid w-72 max-w-[calc(100vw-2.5rem)] gap-4 rounded-lg border bg-surface-raised p-4 shadow-md motion-safe:animate-scale-in">
      <FormField id="uploadedFrom" label="Uploaded from">
        <Input
          id="uploadedFrom"
          name="uploadedFrom"
          type="date"
          value={from}
          max={to || undefined}
          onChange={(e) => setFrom(e.target.value)}
        />
      </FormField>
      <FormField id="uploadedTo" label="Uploaded until" hint="Optional. This day is included.">
        <Input
          id="uploadedTo"
          name="uploadedTo"
          type="date"
          value={to}
          min={from || undefined}
          onChange={(e) => setTo(e.target.value)}
        />
      </FormField>
      <input type="hidden" name="tz" value={tz} disabled={!from && !to} />
      <div className="flex justify-end gap-2">
        {(from || to) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation(); // the popover stays open: Apply is still to come
              setFrom('');
              setTo('');
            }}
          >
            Reset
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          onClick={(e) => {
            if (!e.currentTarget.form?.checkValidity()) e.stopPropagation(); // keep the popover, and its message, open
          }}
        >
          Apply
        </Button>
      </div>
    </div>
  );
}
