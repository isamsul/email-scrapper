'use client';

import { useTransition, type ReactNode } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useToast } from '@/providers/toast-provider';
import type { ActionResult } from '@/server/actions/result';

interface ActionButtonProps extends Omit<ButtonProps, 'onClick' | 'loading'> {
  action: () => Promise<ActionResult<unknown>>;
  /** Asks this question in a dialog before running the action. */
  confirm?: string;
  /** Label of the dialog's confirm button; the dialog is styled destructive when `confirmDestructive` is set. */
  confirmLabel?: string;
  confirmDestructive?: boolean;
  children: ReactNode;
}

/** A button that runs one Server Action, shows its pending state and reports the result as a toast. */
export function ActionButton({
  action,
  confirm,
  confirmLabel,
  confirmDestructive,
  children,
  ...props
}: ActionButtonProps) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const dialog = useDisclosure();
  const run = () =>
    start(async () => {
      const res = await action();
      if (res.ok) toast.success(res.message ?? 'Done.');
      else toast.error(res.error.message);
    });
  return (
    <>
      <Button {...props} loading={pending} onClick={confirm ? dialog.onOpen : run}>
        {children}
      </Button>
      {confirm && (
        <ConfirmDialog
          open={dialog.open}
          onClose={dialog.onClose}
          onConfirm={run}
          description={confirm}
          confirmLabel={confirmLabel}
          destructive={confirmDestructive}
        />
      )}
    </>
  );
}
