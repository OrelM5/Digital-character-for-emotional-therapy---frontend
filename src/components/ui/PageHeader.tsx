import { type ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  backLink?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  action,
  backLink,
  className = '',
}: PageHeaderProps) {
  return (
    <header className={['space-y-3 pb-5 border-b border-line', className].filter(Boolean).join(' ')}>
      {backLink && <div>{backLink}</div>}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[1.75rem] font-semibold text-ink leading-tight tracking-tight">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}

