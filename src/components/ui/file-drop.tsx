'use client';

import { cn } from 'cn';
import { FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';

interface FileDropProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

const kb = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

/** A file picker that also takes dropped files. The real <input type="file"> stays reachable by keyboard. */
export function FileDrop({
  files,
  onFilesChange,
  accept = '.csv,text/csv',
  multiple = true,
  disabled,
  invalid,
  describedBy,
}: FileDropProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const add = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of list) if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    onFilesChange(multiple ? next : next.slice(-1));
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!disabled) add(e.dataTransfer.files);
  };

  return (
    <div className="grid gap-3">
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-150',
          'hover:border-primary hover:bg-info-soft/50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
          over && 'border-primary bg-info-soft',
          invalid && 'border-destructive',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        <UploadCloud aria-hidden className="size-8 text-primary" />
        <span className="font-medium">Drop CSV files here, or browse</span>
        <span className="text-xs text-muted-foreground">
          One list per file. A column named website, url or domain is found automatically.
        </span>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className="sr-only"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = '';
          }}
        />
      </label>
      {files.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="Chosen files">
          {files.map((f) => (
            <li
              key={`${f.name}-${f.size}`}
              className="flex items-center gap-3 rounded-lg border bg-surface px-3 py-2 text-sm motion-safe:animate-slide-up"
            >
              <FileSpreadsheet aria-hidden className="size-4 text-success" />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-xs text-muted-foreground tabular">{kb(f.size)}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onFilesChange(files.filter((x) => x !== f))}
                aria-label={`Remove ${f.name}`}
                className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
