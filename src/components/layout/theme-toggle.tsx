'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { Tooltip } from '@/components/ui/tooltip';

const ORDER = ['light', 'dark', 'system'] as const;
const ICON = { light: Sun, dark: Moon, system: Monitor } as const;
const LABEL = { light: 'Light theme', dark: 'Dark theme', system: 'System theme' } as const;

const subscribe = () => () => {};

/** Cycles light → dark → system. Renders a neutral icon until mounted, so server and client markup match. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const current = (
    mounted && ORDER.includes(theme as (typeof ORDER)[number]) ? theme : 'system'
  ) as (typeof ORDER)[number];
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]!;
  const Icon = ICON[current];
  return (
    <Tooltip content={`${LABEL[current]} (switch to ${LABEL[next].toLowerCase()})`} side="bottom" align="end">
      <button
        type="button"
        onClick={() => setTheme(next)}
        aria-label={`Theme: ${LABEL[current]}. Switch to ${LABEL[next]}`}
        className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Icon aria-hidden className="size-4" />
      </button>
    </Tooltip>
  );
}
