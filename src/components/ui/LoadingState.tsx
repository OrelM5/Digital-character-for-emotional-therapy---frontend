export interface LoadingStateProps {
  label?: string;
  variant?: 'cards' | 'list' | 'detail' | 'form';
  className?: string;
}

export function LoadingState({
  label = 'טוען נתונים...',
  variant = 'cards',
  className = '',
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={['space-y-4', className].filter(Boolean).join(' ')}
    >
      <span className="sr-only">{label}</span>

      {variant === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-surface rounded-xl border border-line p-5 space-y-4 animate-pulse"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-surface-muted shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-32 bg-surface-muted rounded" />
                  <div className="h-3 w-20 bg-surface-muted rounded" />
                </div>
              </div>
              <div className="h-3.5 w-3/4 bg-surface-muted rounded" />
              <div className="pt-3 border-t border-line flex gap-2.5">
                <div className="h-9 flex-1 bg-surface-muted rounded-lg" />
                <div className="h-9 w-24 bg-surface-muted rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      )}

      {variant === 'list' && (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-surface rounded-xl border border-line p-5 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="space-y-2 flex-1">
                <div className="h-4 w-44 bg-surface-muted rounded" />
                <div className="h-3.5 w-32 bg-surface-muted rounded" />
              </div>
              <div className="h-9 w-28 bg-surface-muted rounded-lg shrink-0" />
            </div>
          ))}
        </div>
      )}

      {variant === 'detail' && (
        <div className="space-y-5 animate-pulse" aria-hidden="true">
          <div className="bg-surface rounded-xl border border-line p-6 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-surface-muted shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-6 w-44 bg-surface-muted rounded" />
              <div className="h-4 w-24 bg-surface-muted rounded" />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-surface rounded-xl border border-line p-6 space-y-4">
              <div className="h-4 w-32 bg-surface-muted rounded" />
              <div className="h-3.5 w-full bg-surface-muted rounded" />
              <div className="h-3.5 w-5/6 bg-surface-muted rounded" />
              <div className="h-3.5 w-2/3 bg-surface-muted rounded" />
            </div>
            <div className="lg:col-span-4 bg-surface rounded-xl border border-line p-6 space-y-3">
              <div className="h-4 w-28 bg-surface-muted rounded" />
              <div className="h-3.5 w-full bg-surface-muted rounded" />
              <div className="h-3.5 w-4/5 bg-surface-muted rounded" />
            </div>
          </div>
        </div>
      )}

      {variant === 'form' && (
        <div className="space-y-5 animate-pulse" aria-hidden="true">
          <div className="bg-surface rounded-xl border border-line p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-surface-muted shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-5 w-40 bg-surface-muted rounded" />
                <div className="h-3.5 w-28 bg-surface-muted rounded" />
              </div>
            </div>
            <div className="h-10 w-full bg-surface-muted rounded-lg" />
            <div className="h-10 w-1/3 bg-surface-muted rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}

