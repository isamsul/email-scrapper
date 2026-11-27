import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** A native checkbox, styled: keyboard, forms and screen readers work as they do natively. */
export function Checkbox({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <input
      type="checkbox"
      className={cn(
        'peer size-4 shrink-0 cursor-pointer appearance-none rounded-sm border border-input bg-surface shadow-xs transition-colors duration-150',
        'checked:border-primary checked:bg-primary hover:border-primary',
        "bg-center bg-no-repeat checked:bg-[url('data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22white%22%3E%3Cpath%20d%3D%22M12.2%204.6a.75.75%200%200%201%200%201.06l-5%205a.75.75%200%200%201-1.06%200l-2.4-2.4a.75.75%200%201%201%201.06-1.06l1.87%201.87%204.47-4.47a.75.75%200%200%201%201.06%200z%22/%3E%3C/svg%3E')]",
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}
