'use client';

import { cn } from 'cn';
import type { LucideIcon } from 'lucide-react';
import { ActionButton } from '@/components/shared/action-button';
import { Tooltip } from '@/components/ui/tooltip';
import type { bulkListAction } from '../lists.actions';

interface BulkItemProps {
  label: string;
  hint: string;
  icon: LucideIcon;
  action: () => ReturnType<typeof bulkListAction>;
  confirm?: string;
  confirmLabel?: string;
  destructive?: boolean;
  /** Menu rows are full width with the label always visible; on narrower screens the bar shows icons only. */
  menu?: boolean;
}

/** One action of the bulk bar: a button with a tooltip, or a row of its "More" menu. */
export function BulkItem({
  label,
  hint,
  icon: Icon,
  action,
  confirm,
  confirmLabel,
  destructive,
  menu,
}: BulkItemProps) {
  const button = (
    <ActionButton
      size="sm"
      variant="ghost"
      aria-label={label}
      action={action}
      confirm={confirm}
      confirmLabel={confirmLabel}
      confirmDestructive={destructive}
      className={cn(
        menu ? 'w-full justify-start' : 'max-xl:w-8 max-xl:px-0',
        destructive && 'text-destructive hover:bg-destructive-soft',
      )}
    >
      <Icon aria-hidden />
      <span className={cn(!menu && 'max-xl:sr-only')}>{label}</span>
    </ActionButton>
  );
  return menu ? button : <Tooltip content={hint}>{button}</Tooltip>;
}
