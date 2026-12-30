import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastProps {
  message: string | null;
  onClose: () => void;
  variant?: 'success' | 'error';
  closeLabel?: string;
}

export function Toast({
  message,
  onClose,
  variant = 'success',
  closeLabel = 'סגור הודעה',
}: ToastProps) {
  if (!message) return null;

  const isSuccess = variant === 'success';
  const Icon = isSuccess ? CheckCircle2 : AlertCircle;

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'fixed bottom-6 end-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-elevated max-w-sm',
        isSuccess
          ? 'bg-status-success-bg border-status-success-border text-status-success-ink'
          : 'bg-status-danger-bg border-status-danger-border text-status-danger-ink',
      ].join(' ')}
    >
      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="text-sm font-medium leading-snug">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="ms-2 p-1 rounded-md opacity-75 hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-therapy-medium shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

