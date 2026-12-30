import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  headerActions?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  role?: 'dialog' | 'alertdialog';
  closeLabel?: string;
  bodyClassName?: string;
  children: ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
  xl: 'max-w-6xl',
};

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  headerActions,
  footer,
  size = 'md',
  role = 'dialog',
  closeLabel = 'סגור חלונית',
  bodyClassName = 'p-6',
  children,
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-ink/45 transition-opacity"
      onClick={onClose}
    >
      <div
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        className={[
          'relative w-full bg-surface rounded-2xl shadow-elevated border border-line flex flex-col max-h-[92vh] overflow-hidden text-start text-ink',
          SIZE_CLASSES[size],
        ].join(' ')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-line bg-surface shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div
                className="w-10 h-10 rounded-xl bg-therapy-soft text-therapy-ink border border-therapy-border flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-lg sm:text-xl font-semibold text-ink truncate"
              >
                {title}
              </h2>
              {subtitle && (
                <div className="text-sm text-ink-muted mt-0.5">{subtitle}</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              title={closeLabel}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-line bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className={['flex-1 min-h-0 overflow-y-auto', bodyClassName].join(' ')}>
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-line bg-surface-muted/40 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

