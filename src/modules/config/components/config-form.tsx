'use client';

import type { ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { applyActionResult, useZodForm } from '@/hooks/use-zod-form';
import { formatDateTime } from '@/lib/format';
import { useToast } from '@/providers/toast-provider';
import { updateConfigAction } from '../config.actions';
import { updateConfigSchema } from '../config.schema';
import type { ScraperConfigDto } from '../config.types';
import { CacheSection, ConcurrencySection, CrawlSection } from './config-sections';

function SectionHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <CardHeader>
      <div>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{children}</CardDescription>
      </div>
    </CardHeader>
  );
}

/** The global scraper settings. Saved settings apply to jobs that start afterwards. */
export function ConfigForm({ config, canEdit }: { config: ScraperConfigDto; canEdit: boolean }) {
  const { updatedAt: _u, updatedBy: _b, ...defaults } = config;
  const form = useZodForm(updateConfigSchema, { defaultValues: defaults });
  const toast = useToast();
  const { control, formState } = form;
  const ro = !canEdit || formState.isSubmitting;

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await updateConfigAction(values);
    if (applyActionResult(form, res)) {
      form.reset({ ...values, version: res.data.version });
      toast.success(res.message ?? 'Saved.');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      {!canEdit && (
        <Alert tone="info" title="Read only">
          Only administrators can change the scraper configuration.
        </Alert>
      )}
      {formState.errors.root?.server && <Alert tone="danger" title={formState.errors.root.server.message} />}
      <Card>
        <SectionHeader title="Crawl depth and time">
          Per website. The default is the deep crawl: no page cap, unlimited depth, 20 minutes.
        </SectionHeader>
        <CrawlSection control={control} disabled={ro} />
      </Card>
      <Card>
        <SectionHeader title="Concurrency">
          Higher values are faster but use more memory. The defaults fit a 2 GB server.
        </SectionHeader>
        <ConcurrencySection control={control} disabled={ro} />
      </Card>
      <Card>
        <SectionHeader title="Page cache and checks">
          Every fetched page is stored once and reused by every list.
        </SectionHeader>
        <CacheSection control={control} disabled={ro} />
        <CardFooter className="justify-between">
          <p className="text-xs text-muted-foreground">
            Last saved{' '}
            <time dateTime={config.updatedAt} suppressHydrationWarning>
              {formatDateTime(config.updatedAt)}
            </time>{' '}
            · version {config.version}
          </p>
          {canEdit && (
            <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>
              Save configuration
            </Button>
          )}
        </CardFooter>
      </Card>
    </form>
  );
}
