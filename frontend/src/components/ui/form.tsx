import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import clsx from 'clsx';

export function Field({
  label,
  error,
  hint,
  children,
  className,
  id,
}: {
  label: string;
  error?: string | null;
  hint?: string;
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode;
  className?: string;
  id?: string;
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const msgId = `${fieldId}-msg`;
  return (
    <div className={clsx('flex flex-col gap-2', className)}>
      <label htmlFor={fieldId} className="text-sm font-semibold tracking-[-0.02em] text-ink-strong">
        {label}
      </label>
      {children({
        id: fieldId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? msgId : undefined,
      })}
      {(error || hint) && (
        <p id={msgId} className={clsx('text-xs', error ? 'text-danger' : 'text-ink-muted')} role={error ? 'alert' : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

const inputBase =
  'w-full rounded-card border border-line bg-surface px-5 text-xs font-medium tracking-[-0.02em] text-ink-strong outline-none transition-shadow placeholder:text-ink-muted focus:border-primary focus:shadow-focus aria-[invalid=true]:border-danger';

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={clsx(inputBase, 'h-[50px]', className)} {...props} />;
});

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={clsx(inputBase, 'min-h-[96px] py-3 leading-5', className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <div className="relative">
      <select ref={ref} className={clsx(inputBase, 'h-[50px] appearance-none pr-12', className)} {...props}>
        {children}
      </select>
      <svg
        aria-hidden
        width="15"
        height="8"
        viewBox="0 0 15 8"
        className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-ink-strong"
      >
        <path d="M1 1l6.5 6L14 1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  );
});

export function RadioCard({
  name,
  value,
  checked,
  onChange,
  label,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <label
      className={clsx(
        'flex h-[50px] w-full cursor-pointer items-center justify-between rounded-card border px-5 text-xs font-medium tracking-[-0.02em] text-ink-strong sm:w-[184px]',
        checked ? 'border-primary' : 'border-line',
      )}
    >
      {label}
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="peer sr-only" />
      <span
        aria-hidden
        className={clsx(
          'h-5 w-5 rounded-full peer-focus-visible:shadow-focus',
          checked ? 'border-4 border-primary' : 'border-2 border-line',
        )}
      />
    </label>
  );
}
