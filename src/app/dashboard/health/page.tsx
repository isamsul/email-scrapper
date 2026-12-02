import { Activity, Database, Server, Timer } from 'lucide-react';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { LiveRefresh } from '@/components/shared/live-refresh';
import { StatCard } from '@/components/shared/stat-card';
import { Alert } from '@/components/ui/alert';
import { requireAdmin } from '@/modules/auth/session';
import { apiQueryRaw } from '@/server/api-health';

export const metadata: Metadata = { title: 'System health' };

export default async function HealthPage() {
  await requireAdmin();
  const h = await apiQueryRaw(); // GET /api/health, the same report Docker and monitors read
  return (
    <>
      <LiveRefresh />
      <PageHeader title="System health" description="The database, the workers and the queue." />
      {h.workers === 0 && (
        <Alert tone="warning" title="No worker is connected" className="mb-6">
          Queued jobs wait until a worker runs (docker compose service “worker”, or npm run start:worker).
        </Alert>
      )}
      <section aria-label="Health" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Status" value={h.status} icon={Activity} />
        <StatCard label="Database" value={h.db.ok ? `${h.db.latencyMs} ms` : 'down'} icon={Database} />
        <StatCard label="Workers online" value={h.workers} icon={Server} />
        <StatCard
          label="Queue"
          value={`${h.queue.running} running`}
          icon={Timer}
          hint={`${h.queue.queued} queued`}
        />
      </section>
    </>
  );
}
