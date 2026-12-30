import { type ReactNode } from 'react';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={[
        'text-center py-14 px-6 bg-surface rounded-xl border border-dashed border-line-strong space-y-4',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className="mx-auto w-12 h-12 rounded-xl bg-surface-muted text-ink-muted flex items-center justify-center"
        aria-hidden="true"
      >
        {icon}
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        <h3 className="text-lg font-semibold text-ink">{title}</h3>
        {description && (
          <p className="text-sm text-ink-muted leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-1 flex justify-center">{action}</div>}
    </div>
  );
}

