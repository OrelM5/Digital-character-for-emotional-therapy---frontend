import { type ReactNode } from 'react';

export interface BadgeProps {
  children: ReactNode;
  variant?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
  dot?: boolean;
  pulse?: boolean;
  icon?: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  neutral: 'bg-surface-muted text-ink-secondary border-line',
  accent: 'bg-therapy-soft text-therapy-ink border-therapy-border',
  success: 'bg-status-success-bg text-status-success-ink border-status-success-border',
  warning: 'bg-status-warning-bg text-status-warning-ink border-status-warning-border',
  danger: 'bg-status-danger-bg text-status-danger-ink border-status-danger-border',
  info: 'bg-status-info-bg text-status-info-ink border-status-info-border',
};

const DOT_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  neutral: 'bg-ink-muted',
  accent: 'bg-therapy-medium',
  success: 'bg-status-success-ink',
  warning: 'bg-status-warning-ink',
  danger: 'bg-status-danger',
  info: 'bg-status-info-ink',
};

export function Badge({
  children,
  variant = 'neutral',
  dot = false,
  pulse = false,
  icon,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {dot && (
        <span
          className={[
            'w-1.5 h-1.5 rounded-full shrink-0',
            DOT_CLASSES[variant],
            pulse ? 'animate-pulse-soft' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden="true"
        />
      )}
      {icon && (
        <span className="shrink-0 inline-flex items-center" aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </span>
  );
}

