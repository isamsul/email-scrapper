import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { getSessionUser } from '@/modules/auth/session';
import { ConfigForm } from '@/modules/config/components/config-form';
import { getConfig } from '@/modules/config/config.queries';

export const metadata: Metadata = { title: 'Scraper config' };

export default async function ConfigPage() {
  const [{ data: config }, user] = await Promise.all([getConfig(), getSessionUser()]);
  return (
    <>
      <PageHeader
        title="Scraper configuration"
        description="Global settings every job uses. A running job keeps the settings it started with. robots.txt is respected by default."
      />
      <ConfigForm config={config} canEdit={user?.role === 'ADMIN'} />
    </>
  );
}
