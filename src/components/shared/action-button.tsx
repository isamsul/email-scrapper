'use client';

import { useTransition, type ReactNode } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useToast } from '@/providers/toast-provider';
import type { ActionResult } from '@/server/actions/result';

interface ActionButtonProps extends Omit<ButtonProps, 'onClick' | 'loading'> {
  action: () => Promise<ActionResult<unknown>>;
  confirm?: string;
  children: ReactNode;
}

/** A button that runs one Server Action, shows its pending state and reports the result as a toast. */
export function ActionButton({ action, confirm, children, ...props }: ActionButtonProps) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button
      {...props}
      loading={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const res = await action();
          if (res.ok) toast.success(res.message ?? 'Done.');
          else toast.error(res.error.message);
        });
      }}
    >
      {children}
    </Button>
  );
}
