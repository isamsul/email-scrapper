'use client';

import { Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import type { ExportFormat } from '../exports.filename';
import type { ExportParams } from '../exports.schema';
import type { ListOptionDto } from '../exports.types';
import { ColumnFields, RowFields, ScopeFields } from './export-dialog-fields';
import { FormatFields, HistoryFields } from './export-history-fields';
import { previewFileName, toQuery } from './export-params';
import { useExportCount } from './use-export-count';
import { useTableSync } from './use-table-sync';

const FORM_ID = 'export-csv-form';

interface ExportDialogProps {
  /** The table's current search and filters: the dialog starts from them. */
  params: ExportParams;
  /** The table's own URL values to keep when the dialog changes its filters: sort, order, page size. */
  keep: Record<string, string | undefined>;
  categories: { id: number; name: string }[];
  lists: ListOptionDto[];
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

/**
 * "Export": a dialog that starts from what the table shows. Every option can be changed; the row count and the
 * file name update as you go, and the table behind it follows the filter options (not the columns), so it keeps
 * showing exactly what the file will have. With several categories it asks for one file each (a ZIP) or a single CSV.
 * The download itself is a plain GET to the CSV or ZIP endpoint (the hidden form), so the file streams straight from
 * the database, whatever its size.
 */
export function ExportDialog({ params: initial, keep, categories, lists }: ExportDialogProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ExportParams>(initial);
  const [choice, setChoice] = useState<ExportFormat>('zip');
  const { value, pending } = useExportCount(draft, open);
  const { flush } = useTableSync(draft, initial, keep, open);
  const close = () => {
    flush();
    setOpen(false);
  };
  const change = (patch: ExportParams) => setDraft((d) => ({ ...d, ...patch }));
  const failed = value !== null && 'error' in value;
  const counted = value !== null && 'rows' in value ? value : null;
  const categoryCount = counted?.categories ?? 0;
  const format = categoryCount > 1 ? choice : 'csv'; // one category is always one plain CSV

  return (
    <>
      <Button
        onClick={() => {
          setDraft(initial);
          setOpen(true);
        }}
      >
        <Download aria-hidden /> Export
      </Button>
      <Modal
        open={open}
        onClose={close}
        size="lg"
        title="Export emails"
        description="Starts from the filters of the table, and the table follows what you change here. The file has exactly the rows counted below."
        footer={
          <>
            <div className="mr-auto min-w-0 flex-1 basis-56 text-sm" aria-live="polite">
              <p className="flex items-center gap-2 font-medium">
                {pending && (
                  <Loader2 aria-hidden className="size-3.5 text-muted-foreground motion-safe:animate-spin" />
                )}
                {value === null ? (
                  <span className="text-muted-foreground">Counting…</span>
                ) : failed ? (
                  <span className="text-destructive">{value.error}</span>
                ) : (
                  <span className={pending ? 'text-muted-foreground' : undefined}>
                    {plural(value.rows, 'email', 'emails')} from {plural(value.lists, 'list', 'lists')}
                  </span>
                )}
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground" title="File name">
                {previewFileName(draft, lists, categories, format)}
              </p>
            </div>
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} disabled={pending || !counted?.rows}>
              <Download aria-hidden /> Download {format === 'zip' ? 'ZIP' : 'CSV'}
            </Button>
          </>
        }
      >
        {/* Only the hidden values are in the form (the controls beside it), so Enter in a field never downloads. */}
        <form
          id={FORM_ID}
          method="get"
          action={`/api/v1/exports/${format}`}
          onSubmit={() => setTimeout(close, 200)}
        >
          {Object.entries(toQuery(draft)).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
        </form>
        <div className="grid gap-6">
          <ScopeFields params={draft} onChange={change} categories={categories} lists={lists} />
          <HistoryFields params={draft} onChange={change} />
          <RowFields params={draft} onChange={change} />
          <ColumnFields params={draft} onChange={change} />
          {categoryCount > 1 && (
            <FormatFields categories={categoryCount} format={choice} onChange={setChoice} />
          )}
        </div>
      </Modal>
    </>
  );
}
