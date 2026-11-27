import { Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface FilterBarProps {
  action: string;
  q?: string;
  placeholder: string;
  hidden?: Record<string, string | undefined>;
  children?: ReactNode;
}

/**
 * Search and filters as a plain GET form: the URL holds the state, so results are server-rendered, shareable
 * and work without JavaScript.
 */
export function FilterBar({ action, q, placeholder, hidden, children }: FilterBarProps) {
  return (
    <form
      action={action}
      method="get"
      role="search"
      className="flex flex-wrap items-end gap-2 border-b px-5 py-3"
    >
      {Object.entries(hidden ?? {}).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
      <div className="relative min-w-48 flex-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <label htmlFor="q" className="sr-only">
          Search
        </label>
        <Input id="q" name="q" type="search" defaultValue={q} placeholder={placeholder} className="pl-9" />
      </div>
      {children}
      <Button type="submit" variant="secondary">
        Apply
      </Button>
    </form>
  );
}
