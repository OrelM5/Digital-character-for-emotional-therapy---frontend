import { type ReactNode } from 'react';

export interface CardProps {
  children: ReactNode;
  title?: string;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_CLASSES: Record<NonNullable<CardProps['padding']>, string> = {
  none: 'p-0',
  sm: 'p-3.5',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({ children, title, className = '', padding = 'md' }: CardProps) {
  return (
    <div
      className={[
        'bg-surface rounded-xl border border-line shadow-card text-ink',
        PADDING_CLASSES[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {title && (
        <h3 className="text-base font-semibold text-ink mb-3">{title}</h3>
      )}
      {children}
    </div>
  );
}
