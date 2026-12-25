'use client';

import { cn } from 'cn';
import { CopyCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';

/**
 * "Each email once" in the filter form, an icon that stays pressed while on: it is on unless the URL says `unique=0`. Only the off state travels (as a hidden
 * input), so the default view has a clean URL; a change submits the form like the other filters do.
 */
export function UniqueSwitch({ on }: { on: boolean }) {
  const [checked, setChecked] = useState(on);
  const hidden = useRef<HTMLInputElement>(null);
  const changed = useRef(false);

  // Clear and back/forward bring the URL's choice (adjusted while rendering, so the focused switch stays mounted).
  const [seen, setSeen] = useState(on);
  if (seen !== on) {
    setSeen(on);
    setChecked(on);
  }

  useEffect(() => {
    if (!changed.current) return;
    changed.current = false;
    hidden.current?.form?.requestSubmit();
  }, [checked]);

  const label = checked ? 'Each email once: on' : 'Each email once: off';

  return (
    <>
      <Tooltip content={label}>
        <Button
          variant="outline"
          size="icon"
          aria-label="Each email once"
          aria-pressed={checked}
          className={cn(checked && 'border-primary bg-info-soft text-primary')}
          onClick={() => {
            changed.current = true;
            setChecked(!checked);
          }}
        >
          <CopyCheck aria-hidden />
        </Button>
      </Tooltip>
      <input ref={hidden} type="hidden" name="unique" value="0" disabled={checked} />
    </>
  );
}
