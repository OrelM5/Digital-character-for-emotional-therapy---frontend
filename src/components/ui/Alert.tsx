import { type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export interface AlertProps {
  variant?: 'error' | 'warning' | 'info' | 'success';
  children: ReactNode;
  action?: ReactNode;
  role?: 'alert' | 'status';
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<AlertProps['variant']>, string> = {
  error: 'bg-status-danger-bg border-status-danger-border text-status-danger-ink',
  warning: 'bg-status-warning-bg border-status-warning-border text-status-warning-ink',
  info: 'bg-status-info-bg border-status-info-border text-status-info-ink',
  success: 'bg-status-success-bg border-status-success-border text-status-success-ink',
};

const VARIANT_ICONS = {
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
  success: CheckCircle2,
};

export function Alert({
  variant = 'info',
  children,
  action,
  role,
  className = '',
}: AlertProps) {
  const Icon = VARIANT_ICONS[variant];
  const resolvedRole = role ?? (variant === 'error' || variant === 'warning' ? 'alert' : 'status');

  return (
    <div
      role={resolvedRole}
      className={[
        'rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm leading-relaxed',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

