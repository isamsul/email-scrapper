'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import { Switch } from '@/components/ui/switch';
import { EXPORT_COLUMNS } from '../exports.columns';
import type { ExportParams } from '../exports.schema';
import type { ListOptionDto } from '../exports.types';
import { columnsOf, COLUMN_LABELS, splitCsv } from './export-params';

interface FieldsProps {
  params: ExportParams;
  onChange: (patch: ExportParams) => void;
  categories: { id: number; name: string }[];
  lists: ListOptionDto[];
}

/** A titled group of the dialog. */
export const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <fieldset className="grid gap-3">
    <legend className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {title}
    </legend>
    {children}
  </fieldset>
);

/** Which emails: the search, the categories and the lists. */
export function ScopeFields({ params, onChange, categories, lists }: FieldsProps) {
  const cats = new Set(splitCsv(params.categoryId));
  const options = lists
    .filter(
      (l) => !cats.size || cats.has(String(l.categoryId)) || splitCsv(params.lists).includes(String(l.id)),
    )
    .map((l) => ({ value: String(l.id), label: cats.size === 1 ? l.name : `${l.name} · ${l.categoryName}` }));
  return (
    <Section title="Which emails">
      <FormField id="x-q" label="Search text" hint="Only emails whose address, name or website contains it.">
        <Input
          id="x-q"
          type="search"
          value={params.q ?? ''}
          onChange={(e) => onChange({ q: e.target.value })}
          placeholder="Everything"
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="x-categories" label="Categories">
          <MultiCombobox
            id="x-categories"
            values={splitCsv(params.categoryId)}
            onValuesChange={(v) => onChange({ categoryId: v.join(',') })}
            options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
            placeholder="All categories"
            noun="categories"
            searchPlaceholder="Search categories…"
            emptyText="No category found."
          />
        </FormField>
        <FormField id="x-lists" label="Lists">
          <MultiCombobox
            id="x-lists"
            values={splitCsv(params.lists)}
            onValuesChange={(v) => onChange({ lists: v.join(',') })}
            options={options}
            placeholder="All lists"
            noun="lists"
            searchPlaceholder="Search lists…"
            emptyText="No list found."
          />
        </FormField>
      </div>
    </Section>
  );
}

/** Which rows: each email once and the domain endings. */
export function RowFields({ params, onChange }: Pick<FieldsProps, 'params' | 'onChange'>) {
  return (
    <Section title="Which rows">
      <div className="flex items-start gap-3">
        <Switch
          id="x-unique"
          checked={params.unique !== '0'}
          onCheckedChange={(v) => onChange({ unique: v ? '1' : '0' })}
        />
        <div className="grid gap-1">
          <Label htmlFor="x-unique">Each email once</Label>
          <p className="text-xs text-muted-foreground">
            When lists overlap, keep the first row of each address.
          </p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="x-include" label="Only domain endings" hint="e.g. .au, .nz">
          <Input
            id="x-include"
            value={params.include ?? ''}
            onChange={(e) => onChange({ include: e.target.value })}
            placeholder=".com.au, .nz"
          />
        </FormField>
        <FormField id="x-exclude" label="Leave out domain endings" hint="e.g. .gov, .edu">
          <Input
            id="x-exclude"
            value={params.exclude ?? ''}
            onChange={(e) => onChange({ exclude: e.target.value })}
            placeholder=".gov, .edu"
          />
        </FormField>
      </div>
      <div className="flex items-start gap-3">
        <Checkbox
          id="x-generic"
          checked={params.generic === '1'}
          onChange={(e) => onChange({ generic: e.target.checked ? '1' : '' })}
        />
        <div className="grid gap-1">
          <Label htmlFor="x-generic">Also keep generic endings</Label>
          <p className="text-xs text-muted-foreground">
            .com, .org, .io … (any ending that is not a country), together with the endings above.
          </p>
        </div>
      </div>
    </Section>
  );
}

/** Which columns the CSV has; the email is always there. */
export function ColumnFields({ params, onChange }: Pick<FieldsProps, 'params' | 'onChange'>) {
  const chosen = new Set(columnsOf(params));
  const toggle = (c: string, on: boolean) => {
    const next = new Set(chosen).add('email');
    if (on) next.add(c);
    else next.delete(c);
    onChange({ columns: EXPORT_COLUMNS.filter((x) => next.has(x)).join(',') });
  };
  return (
    <Section title="Columns">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {EXPORT_COLUMNS.map((c) => (
          <div key={c} className="flex items-center gap-2">
            <Checkbox
              id={`x-col-${c}`}
              checked={chosen.has(c)}
              disabled={c === 'email'}
              onChange={(e) => toggle(c, e.target.checked)}
            />
            <Label htmlFor={`x-col-${c}`}>{COLUMN_LABELS[c]}</Label>
          </div>
        ))}
      </div>
    </Section>
  );
}
