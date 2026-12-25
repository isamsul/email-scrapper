'use client';

import { cn } from 'cn';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const WIDTH = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' } as const;

/**
 * A modal dialog on the native <dialog> element: the browser traps focus, makes the page inert, closes on Esc
 * and restores focus to the opener. A click on the backdrop closes it too.
 */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-xl border bg-surface-raised p-0 text-foreground shadow-lg backdrop:bg-overlay',
        'backdrop:motion-safe:animate-fade-in open:motion-safe:animate-scale-in',
        WIDTH[size],
      )}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <header
            className={cn(
              'flex shrink-0 items-start justify-between gap-4 px-5 py-4',
              children && 'border-b',
            )}
          >
            <div>
              <h2 id={titleId} className="text-base font-semibold">
                {title}
              </h2>
              {description && (
                <p id={descId} className="mt-1 text-sm text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="size-4" aria-hidden />
            </button>
          </header>
          {/* `relative`: absolutely placed content (screen-reader text) stays in this scroll area, so the dialog
              itself never gets a second scrollbar. */}
          {children && <div className="relative min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>}
          {footer && (
            <footer
              className={cn('flex shrink-0 flex-wrap justify-end gap-2 px-5 py-3', children && 'border-t')}
            >
              {footer}
            </footer>
          )}
        </div>
      )}
    </dialog>
  );
}
