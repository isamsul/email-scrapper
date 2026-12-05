import type { ReactNode } from 'react';

/**
 * The page's <h1>, its description and actions. The actions sit beside the title, or, with
 * `actionsPlacement="below"`, in a row of their own under it (for pages with many buttons).
 */
export function PageHeader({
  title,
  description,
  actions,
  actionsPlacement = 'side',
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  actionsPlacement?: 'side' | 'below';
}) {
  const heading = (
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
      {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
    </div>
  );
  if (actionsPlacement === 'below')
    return (
      <div className="mb-4 grid shrink-0 gap-3">
        {heading}
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    );
  return (
    <div className="mb-4 flex shrink-0 flex-wrap items-end justify-between gap-4">
      {heading}
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
