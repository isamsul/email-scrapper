'use client';

import { ArrowDown, ArrowUp, Pause, Play, RotateCcw, Square, Trash2 } from 'lucide-react';
import { ActionButton } from '@/components/shared/action-button';
import { Tooltip } from '@/components/ui/tooltip';
import { useIsAdmin } from '@/providers/auth-provider';
import {
  cancelJobAction,
  deleteJobAction,
  pauseJobAction,
  requeueJobAction,
  resumeJobAction,
  retryCrashedAction,
  setJobPriorityAction,
} from '../jobs.actions';
import type { JobStatusValue } from '../jobs.types';

interface JobActionsProps {
  id: number;
  status: JobStatusValue;
  priority: number;
  listId: number;
  crashedSites: number;
}

/** Priority arrows for a queued job (higher runs first, -10…10). */
function PriorityControls({ id, priority }: Pick<JobActionsProps, 'id' | 'priority'>) {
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

/** Removes an ended job from the history (admins only); the list and its results are kept. */
function DeleteJobButton({ id }: { id: number }) {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;
  return (
    <Tooltip content="Delete job" align="end">
      <ActionButton
        size="icon-sm"
        variant="ghost"
        className="text-destructive hover:bg-destructive-soft"
        aria-label="Delete job"
        confirm="Delete this job from the history? The list and its results are kept."
        confirmLabel="Delete job"
        confirmDestructive
        action={() => deleteJobAction(id)}
      >
        <Trash2 aria-hidden />
      </ActionButton>
    </Tooltip>
  );
}

function CancelButton({ id, status }: { id: number; status: JobStatusValue }) {
  return (
    <Tooltip content="Cancel" align="end">
      <ActionButton
        size="icon-sm"
        variant="ghost"
        className="text-destructive hover:bg-destructive-soft"
        aria-label="Cancel"
        action={() => cancelJobAction(id)}
        confirmLabel="Stop job"
        confirmDestructive
        confirm={
          status === 'RUNNING'
            ? 'Stop this job? Sites in progress are not stored and the job ends.'
            : undefined
        }
      >
        <Square aria-hidden />
      </ActionButton>
    </Tooltip>
  );
}

export function JobActions({ id, status, priority, listId, crashedSites }: JobActionsProps) {
  if (status === 'QUEUED' || status === 'RUNNING' || status === 'PAUSED') {
    return (
      <span className="inline-flex items-center gap-2">
        {status === 'QUEUED' && <PriorityControls id={id} priority={priority} />}
        {status === 'PAUSED' ? (
          <Tooltip content="Resume">
            <ActionButton
              size="icon-sm"
              variant="ghost"
              aria-label="Resume"
              action={() => resumeJobAction(id)}
            >
              <Play aria-hidden />
            </ActionButton>
          </Tooltip>
        ) : (
          <Tooltip content="Pause">
            <ActionButton size="icon-sm" variant="ghost" aria-label="Pause" action={() => pauseJobAction(id)}>
              <Pause aria-hidden />
            </ActionButton>
          </Tooltip>
        )}
        <CancelButton id={id} status={status} />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      {crashedSites > 0 && (
        <ActionButton size="sm" variant="outline" action={() => retryCrashedAction(listId)}>
          Retry crashed
        </ActionButton>
      )}
      {(status === 'FAILED' || status === 'CANCELLED') && (
        <Tooltip content="Run again">
          <ActionButton
            size="icon-sm"
            variant="ghost"
            aria-label="Run again"
            action={() => requeueJobAction(id)}
          >
            <RotateCcw aria-hidden />
          </ActionButton>
        </Tooltip>
      )}
      <DeleteJobButton id={id} />
    </span>
  );
}
