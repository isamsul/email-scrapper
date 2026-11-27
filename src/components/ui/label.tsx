import { cn } from 'cn';
import type { ComponentProps } from 'react';

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return (
    <label
      className={cn(
        'text-sm leading-none font-medium text-foreground select-none peer-disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}
