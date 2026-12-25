'use client';

import { cn } from 'cn';
import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Disclosure, keepOnScreen } from '@/components/ui/disclosure';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { useTimeZone } from '@/hooks/use-time-zone';
import { uploadDatesText } from '@/lib/date-range';

interface UploadDateFilterProps {
  from?: string;
  to?: string;
  /** Only the icon, marked while a date is set; the toolbar then names the days elsewhere (a chip). */
  compact?: boolean;
}

/**
 * The upload date in a popover of a filter form: from one day, up to an optional last day. The days are the user's
 * own, so the browser's time zone travels with them. Apply submits the form (the popover closes with the click).
 */
export function UploadDateFilter({ from, to, compact }: UploadDateFilterProps) {
  const text = uploadDatesText({ uploadedFrom: from, uploadedTo: to });
  const label = text ? `Upload date: ${text}` : 'Upload date';
  return (
    <Disclosure
      className="relative"
      onToggle={keepOnScreen}
      summaryLabel={label}
      tip={compact ? label : undefined}
      summaryClassName={cn(
        buttonVariants({ variant: 'outline', size: compact ? 'icon' : 'md' }),
        'cursor-pointer list-none [&::-webkit-details-marker]:hidden',
        compact && text && 'border-primary bg-info-soft text-primary',
      )}
      summary={
        <>
          <CalendarDays aria-hidden /> {!compact && (text ? `Uploaded ${text}` : 'Upload date')}
        </>
      }
    >
      {/* The fields start over when the URL's values change (Clear, back/forward). */}
      <Fields key={`${from}|${to}`} from={from} to={to} />
    </Disclosure>
  );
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
