import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';

const alertVariants = cva(
  'flex gap-3 rounded-lg border p-3 text-sm motion-safe:animate-slide-up [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0',
  {
    variants: {
      tone: {
        info: 'border-transparent bg-info-soft text-foreground [&>svg]:text-primary',
        success: 'border-transparent bg-success-soft text-foreground [&>svg]:text-success',
        warning: 'border-transparent bg-warning-soft text-warning-foreground [&>svg]:text-warning',
        danger: 'border-transparent bg-destructive-soft text-foreground [&>svg]:text-destructive',
      },
    },
    defaultVariants: { tone: 'info' },
  },
);

const ICON = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle } as const;

interface AlertProps extends VariantProps<typeof alertVariants> {
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** An inline message. Danger alerts are announced at once (role="alert"), the others politely. */
export function Alert({ tone = 'info', title, children, className }: AlertProps) {
  const Icon = ICON[tone ?? 'info'];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn(alertVariants({ tone }), className)}>
      <Icon aria-hidden />
      <div className="grid gap-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-muted-foreground [&_a]:underline">{children}</div>}
      </div>
    </div>
  );
}
