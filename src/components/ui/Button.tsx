import { type ReactNode, type ElementType, type ComponentPropsWithRef } from 'react';
import { Loader2 } from 'lucide-react';

// ── Polymorphic helpers ───────────────────────────────────────────────────
type AsProp<C extends ElementType> = { as?: C };
type PropsToOmit<C extends ElementType, P> = keyof (AsProp<C> & P);
type PolymorphicComponentProp<C extends ElementType, Props = object> = Props &
  AsProp<C> &
  Omit<ComponentPropsWithRef<C>, PropsToOmit<C, Props>>;

// ── Button Props ──────────────────────────────────────────────────────────
export interface ButtonOwnProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
}

export type ButtonProps<C extends ElementType = 'button'> = PolymorphicComponentProp<
  C,
  ButtonOwnProps
>;

const VARIANT_CLASSES: Record<NonNullable<ButtonOwnProps['variant']>, string> = {
  primary:
    'bg-therapy-medium text-white border border-transparent hover:bg-therapy-strong shadow-card',
  secondary:
    'bg-surface text-ink border border-line-strong hover:bg-surface-muted',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:bg-surface-muted hover:text-ink',
  danger:
    'bg-status-danger text-white border border-transparent hover:bg-status-danger-hover shadow-card',
};

const SIZE_CLASSES: Record<NonNullable<ButtonOwnProps['size']>, string> = {
  sm: 'min-h-[34px] px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'min-h-[40px] px-4 py-2 text-sm rounded-lg gap-2',
  lg: 'min-h-[44px] px-5 py-2.5 text-[15px] rounded-xl gap-2',
};

export function Button<C extends ElementType = 'button'>({
  as,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps<C>) {
  const Component = as ?? 'button';
  return (
    <Component
      className={[
        'inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none select-none',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled ?? loading}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        icon && (
          <span className="shrink-0 inline-flex items-center" aria-hidden="true">
            {icon}
          </span>
        )
      )}
      {children}
    </Component>
  );
}
