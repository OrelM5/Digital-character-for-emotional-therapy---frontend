import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
  type ReactNode,
} from 'react';

interface BaseProps {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  endAdornment?: ReactNode;
  as?: 'input' | 'textarea';
}

export type InputProps = BaseProps &
  (
    | ({ as?: 'input' } & InputHTMLAttributes<HTMLInputElement>)
    | ({ as: 'textarea' } & TextareaHTMLAttributes<HTMLTextAreaElement>)
  );

const BASE_CLASSES =
  'w-full border border-line-strong rounded-lg px-3.5 py-2.5 text-sm bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-therapy-medium/30 focus:border-therapy-medium disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed transition-colors';

export const Input = forwardRef<HTMLInputElement | HTMLTextAreaElement, InputProps>(
  (
    { label, error, hint, icon, endAdornment, as: Tag = 'input', className = '', id, ...rest },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = `${inputId}-hint`;
    const errorId = `${inputId}-error`;
    const describedBy = error ? errorId : hint ? hintId : undefined;
    const fieldDir = rest.dir;

    const paddingClasses = [
      icon ? 'ps-10' : '',
      endAdornment ? 'pe-11' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-ink mb-1.5"
          >
            {label}
          </label>
        )}
        <div className="relative" dir={fieldDir}>
          {icon && (
            <span
              className="absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none text-ink-muted inline-flex items-center"
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
          {Tag === 'textarea' ? (
            <textarea
              id={inputId}
              ref={ref as React.Ref<HTMLTextAreaElement>}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={describedBy}
              className={[
                BASE_CLASSES,
                'leading-relaxed',
                paddingClasses,
                error ? 'border-status-danger focus:ring-status-danger/25 focus:border-status-danger' : '',
                className,
              ]
                .filter(Boolean)
                .join(' ')}
              rows={3}
              {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
            />
          ) : (
            <input
              id={inputId}
              ref={ref as React.Ref<HTMLInputElement>}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={describedBy}
              className={[
                BASE_CLASSES,
                paddingClasses,
                error ? 'border-status-danger focus:ring-status-danger/25 focus:border-status-danger' : '',
                className,
              ]
                .filter(Boolean)
                .join(' ')}
              {...(rest as InputHTMLAttributes<HTMLInputElement>)}
            />
          )}
          {endAdornment && (
            <span className="absolute end-1.5 top-1/2 -translate-y-1/2 inline-flex items-center">
              {endAdornment}
            </span>
          )}
        </div>
        {hint && !error && (
          <p id={hintId} className="mt-1.5 text-xs text-ink-muted">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-status-danger-ink">
            {error}
          </p>
        )}
      </div>
    );
  },
);
Input.displayName = 'Input';
