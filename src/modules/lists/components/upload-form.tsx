'use client';

import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FileDrop } from '@/components/ui/file-drop';
import { describedBy, FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { RadioGroup } from '@/components/ui/radio-group';
import { RangeSlider } from '@/components/ui/range-slider';
import { zodFieldErrors } from '@/server/errors/normalize';
import { useToast } from '@/providers/toast-provider';
import type { CategoryDto } from '@/modules/categories/categories.types';
import { importListsAction } from '../lists.actions';
import { importOptionsSchema, uploadFilesSchema } from '../lists.schema';
import type { ImportFileReport } from '../lists.types';
import { ImportReport } from './import-report';

type Start = 'now' | 'later' | 'manual';
type Errors = Record<string, string | undefined>;

const START_OPTIONS = [
  {
    value: 'now' as const,
    label: 'Start now',
    description: 'Queue a scrape job for every file, in alphabetical order.',
  },
  { value: 'later' as const, label: 'Schedule', description: 'Queue the jobs to start at a chosen time.' },
  {
    value: 'manual' as const,
    label: 'Only import',
    description: 'Create the lists; start them later from the list page.',
  },
];

/**
 * Upload of several CSV lists at once. The files and options are checked with the shared Zod schemas here,
 * again in the Server Action and again in the API route.
 */
export function UploadForm({ categories }: { categories: CategoryDto[] }) {
  const [files, setFiles] = useState<File[]>([]);
  const [categoryId, setCategoryId] = useState(String(categories[0]?.id ?? ''));
  const [newCategory, setNewCategory] = useState('');
  const [start, setStart] = useState<Start>('now');
  const [runAt, setRunAt] = useState('');
  const [priority, setPriority] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [reports, setReports] = useState<ImportFileReport[] | null>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const validate = (): Errors | null => {
    const fileCheck = uploadFilesSchema.safeParse(files);
    const opts = importOptionsSchema.safeParse({
      categoryId: newCategory ? undefined : categoryId || undefined,
      newCategory,
      start,
      runAt,
      priority,
    });
    const errs: Errors = {};
    if (!fileCheck.success) errs.files = fileCheck.error.issues[0]?.message;
    if (!opts.success) for (const [k, v] of Object.entries(zodFieldErrors(opts.error))) errs[k] = v[0];
    return Object.keys(errs).length ? errs : null;
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    setErrors(errs ?? {});
    if (errs) return;
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    if (newCategory) fd.set('newCategory', newCategory);
    else fd.set('categoryId', categoryId);
    fd.set('start', start);
    if (start === 'later' && runAt) fd.set('runAt', new Date(runAt).toISOString());
    fd.set('priority', String(priority));
    startTransition(async () => {
      const res = await importListsAction(fd);
      if (!res.ok) {
        setErrors({
          form: res.error.message,
          ...Object.fromEntries(Object.entries(res.error.fieldErrors ?? {}).map(([k, v]) => [k, v[0]])),
        });
        return;
      }
      setReports(res.data);
      setFiles([]);
      toast.success(res.message ?? 'Imported.');
    });
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-6" aria-busy={pending}>
      {errors.form && <Alert tone="danger" title={errors.form} />}
      <FormField id="files" label="CSV files" error={errors.files} hint="Up to 20 files, 10 MB each.">
        <FileDrop
          files={files}
          onFilesChange={setFiles}
          disabled={pending}
          invalid={!!errors.files}
          describedBy={describedBy('files', true, errors.files)}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="categoryId"
          label="Category"
          error={errors.categoryId}
          hint="Lists are grouped by category; exports can combine a category."
        >
          <NativeSelect
            id="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={pending || !!newCategory}
            aria-invalid={!!errors.categoryId}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField
          id="newCategory"
          label="…or a new category"
          error={errors.newCategory}
          hint="Leave empty to use the one on the left."
        >
          <Input
            id="newCategory"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            disabled={pending}
            placeholder="e.g. dentists-au"
            aria-invalid={!!errors.newCategory}
          />
        </FormField>
      </div>
      <RadioGroup
        legend="When to scrape"
        name="start"
        options={START_OPTIONS}
        value={start}
        onValueChange={setStart}
        disabled={pending}
      />
      {start === 'later' && (
        <FormField id="runAt" label="Start at" error={errors.runAt} required>
          <Input
            id="runAt"
            type="datetime-local"
            value={runAt}
            onChange={(e) => setRunAt(e.target.value)}
            disabled={pending}
            aria-invalid={!!errors.runAt}
            className="max-w-xs"
          />
        </FormField>
      )}
      <FormField
        id="priority"
        label={`Priority: ${priority > 0 ? '+' : ''}${priority}`}
        hint="Higher runs first; jobs of equal priority run in the order they were queued."
      >
        <RangeSlider
          id="priority"
          min={-10}
          max={10}
          step={1}
          value={priority}
          onChange={(e) => setPriority(Number(e.target.value))}
          disabled={pending}
          className="max-w-sm"
        />
      </FormField>
      <div>
        <Button type="submit" loading={pending} size="lg">
          {pending ? 'Uploading…' : 'Import lists'}
        </Button>
      </div>
      {reports && <ImportReport reports={reports} />}
    </form>
  );
}
