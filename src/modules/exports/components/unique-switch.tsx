'use client';

import { useEffect, useRef, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

/**
 * "Each email once" in the filter form: on unless the URL says `unique=0`. Only the off state travels (as a hidden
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

  return (
    <div className="flex h-9 items-center gap-2 px-1">
      <Switch
        id="unique"
        checked={checked}
        onCheckedChange={(v) => {
          changed.current = true;
          setChecked(v);
        }}
      />
      <Label htmlFor="unique" className="cursor-pointer">
        Each email once
      </Label>
      <input ref={hidden} type="hidden" name="unique" value="0" disabled={checked} />
    </div>
  );
}
