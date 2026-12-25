'use client';

import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { RadioGroup } from '@/components/ui/radio-group';
import { Select } from '@/components/ui/select';
import { useTimeZone } from '@/hooks/use-time-zone';
import type { ExportFormat } from '../exports.filename';
import type { ExportParams } from '../exports.schema';
import { Section } from './export-dialog-fields';
import { EXPORT_STATUS_OPTIONS } from './export-params';

interface HistoryFieldsProps {
  params: ExportParams;
  onChange: (patch: ExportParams) => void;
}

/** When the lists were uploaded (the user's own days) and whether an address was exported before. */
export function HistoryFields({ params, onChange }: HistoryFieldsProps) {
  const zone = useTimeZone();
  const { uploadedFrom = '', uploadedTo = '' } = params;
  const setDates = (from: string, to: string) =>
    onChange({ uploadedFrom: from, uploadedTo: to, tz: from || to ? zone : '' });
  return (
    <Section title="Upload date and earlier exports">
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <FormField id="x-from" label="Uploaded from">
          <Input
            id="x-from"
            type="date"
            value={uploadedFrom}
            max={uploadedTo || undefined}
            onChange={(e) => setDates(e.target.value, uploadedTo)}
          />
        </FormField>
        <FormField id="x-to" label="Uploaded until" hint="Optional. This day is included.">
          <Input
            id="x-to"
            type="date"
            value={uploadedTo}
            min={uploadedFrom || undefined}
            onChange={(e) => setDates(uploadedFrom, e.target.value)}
          />
        </FormField>
        <FormField id="x-exported" label="Export status">
          <Select
            id="x-exported"
            value={params.exported ?? ''}
            onValueChange={(v) => onChange({ exported: v })}
            options={EXPORT_STATUS_OPTIONS}
          />
        </FormField>
      </div>
    </Section>
  );
}

interface FormatFieldsProps {
  categories: number;
  format: ExportFormat;
  onChange: (format: ExportFormat) => void;
}

/** One file per category or a single one; asked only when the rows come from several categories. */
export function FormatFields({ categories, format, onChange }: FormatFieldsProps) {
  return (
    <Section title="Files">
      <RadioGroup
        legend={<span className="sr-only">Files</span>}
        name="x-format"
        value={format}
        onValueChange={onChange}
        className="sm:grid-cols-2"
        options={[
          {
            value: 'zip',
            label: 'One file per category (ZIP)',
            description: `${categories.toLocaleString('en')} CSV files in one ZIP. All lists of a category go into its one file.`,
          },
          {
            value: 'csv',
            label: 'Everything in one file (CSV)',
            description: 'A single CSV with the emails of all categories.',
          },
        ]}
      />
    </Section>
  );
}
