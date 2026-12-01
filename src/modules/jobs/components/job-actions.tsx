'use client';

import { ArrowDown, ArrowUp, RotateCcw, Square } from 'lucide-react';
import { ActionButton } from '@/components/shared/action-button';
import { Tooltip } from '@/components/ui/tooltip';
import { cancelJobAction, requeueJobAction, setJobPriorityAction } from '../jobs.actions';
import type { JobStatusValue } from '../jobs.types';

interface JobActionsProps {
  id: number;
  status: JobStatusValue;
  priority: number;
}

/** Priority arrows for a queued job (higher runs first, -10…10). */
function PriorityControls({ id, priority }: { id: number; priority: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      <Tooltip content="Raise priority">
        <ActionButton
          size="icon-sm"
          variant="ghost"
          aria-label="Raise priority"
          disabled={priority >= 10}
          action={() => setJobPriorityAction(id, priority + 1)}
        >
          <ArrowUp aria-hidden />
        </ActionButton>
      </Tooltip>
      <span
        className="w-6 text-center text-xs text-muted-foreground tabular"
        aria-label={`Priority ${priority}`}
      >
        {priority > 0 ? `+${priority}` : priority}
      </span>
      <Tooltip content="Lower priority">
        <ActionButton
          size="icon-sm"
          variant="ghost"
          aria-label="Lower priority"
          disabled={priority <= -10}
          action={() => setJobPriorityAction(id, priority - 1)}
        >
          <ArrowDown aria-hidden />
        </ActionButton>
      </Tooltip>
    </span>
  );
}

export function JobActions({ id, status, priority }: JobActionsProps) {
  if (status === 'QUEUED' || status === 'RUNNING') {
    return (
      <span className="inline-flex items-center gap-2">
        {status === 'QUEUED' && <PriorityControls id={id} priority={priority} />}
        <ActionButton
          size="sm"
          variant="outline"
          action={() => cancelJobAction(id)}
          confirmLabel="Stop job"
          confirmDestructive
          confirm={
            status === 'RUNNING'
              ? 'Stop this job? Sites in progress are not stored and the job ends.'
              : undefined
          }
        >
          <Square aria-hidden /> Cancel
        </ActionButton>
      </span>
    );
  }
  if (status === 'FAILED' || status === 'CANCELLED') {
    return (
      <ActionButton size="sm" variant="outline" action={() => requeueJobAction(id)}>
        <RotateCcw aria-hidden /> Run again
      </ActionButton>
    );
  }
  return null;
}
