import { cn } from 'cn';
import { useId, type ReactElement, type ReactNode } from 'react';

interface TooltipProps {
  content: ReactNode;
  side?: 'top' | 'bottom';
  children: ReactElement;
  className?: string;
}

/**
 * A CSS-only tooltip: it shows on hover and on keyboard focus of the wrapped control, and its text is the
 * control's description (aria-describedby on the wrapper's focusable child via the group). No client JS.
 */
export function Tooltip({ content, side = 'top', children, className }: TooltipProps) {
  const id = useId();
  return (
    <span className="group/tip relative inline-flex" aria-describedby={id}>
      {children}
      <span
        role="tooltip"
        id={id}
        className={cn(
          'pointer-events-none absolute left-1/2 z-50 w-max max-w-64 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-xs text-background shadow-md',
          'invisible opacity-0 transition-[opacity,transform] delay-150 duration-150',
          'group-focus-within/tip:visible group-focus-within/tip:opacity-100 group-hover/tip:visible group-hover/tip:opacity-100',
          side === 'top'
            ? 'bottom-full mb-2 translate-y-1 group-hover/tip:translate-y-0'
            : 'top-full mt-2 -translate-y-1 group-hover/tip:translate-y-0',
          className,
        )}
      >
        {content}
      </span>
    </span>
  );
}
