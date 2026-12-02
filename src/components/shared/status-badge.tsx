import { CheckCircle2, Clock, Loader2, PauseCircle, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

type Status =
  'IDLE' | 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED' | 'COMPLETED' | 'CANCELLED' | 'PAUSED' | 'PENDING';

const MAP = {
  IDLE: { tone: 'neutral', label: 'Idle', icon: PauseCircle },
  PENDING: { tone: 'neutral', label: 'Pending', icon: Clock },
  QUEUED: { tone: 'warning', label: 'Queued', icon: Clock },
  RUNNING: { tone: 'primary', label: 'Running', icon: Loader2 },
  DONE: { tone: 'success', label: 'Done', icon: CheckCircle2 },
  COMPLETED: { tone: 'success', label: 'Completed', icon: CheckCircle2 },
  FAILED: { tone: 'danger', label: 'Failed', icon: XCircle },
  PAUSED: { tone: 'warning', label: 'Paused', icon: PauseCircle },
  CANCELLED: { tone: 'neutral', label: 'Cancelled', icon: XCircle },
} as const;

/** A status as a colored badge with an icon and a word (never color alone). */
export function StatusBadge({ status }: { status: Status }) {
  const s = MAP[status];
  return (
    <Badge tone={s.tone}>
      <s.icon aria-hidden className={status === 'RUNNING' ? 'motion-safe:animate-spin' : undefined} />
      {s.label}
    </Badge>
  );
}
