'use client';

import { Trash2 } from 'lucide-react';
import { ActionButton } from '@/components/shared/action-button';
import { Tooltip } from '@/components/ui/tooltip';
import { useIsAdmin } from '@/providers/auth-provider';
import { deleteListAction } from '../lists.actions';

interface Props {
  id: number;
  name: string;
  status: string;
}

/** Icon button in the lists table that deletes a list with its results (admins only; not while a job is active). */
export function DeleteListButton({ id, name, status }: Props) {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;
  const active = status === 'QUEUED' || status === 'RUNNING';
  return (
    <Tooltip content={active ? 'Cancel the job to delete this list' : 'Delete list'} align="end">
      <ActionButton
        size="icon-sm"
        variant="ghost"
        className="text-destructive hover:bg-destructive-soft"
        aria-label={`Delete ${name}`}
        disabled={active}
        confirm={`Delete “${name}” and all its results? This cannot be undone.`}
        confirmLabel="Delete list"
        confirmDestructive
        action={() => deleteListAction(id)}
      >
        <Trash2 aria-hidden />
      </ActionButton>
    </Tooltip>
  );
}
