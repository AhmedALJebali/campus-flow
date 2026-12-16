import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import clsx from 'clsx';
import { SearchNormal1 } from 'iconsax-react';
import { toAppError } from '@/lib/errors';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'violet';
export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean; size?: 'md' | 'lg' }
>(function Button({ variant = 'primary', loading, size = 'lg', className, children, disabled, ...props }, ref) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-card font-sans transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        size === 'lg' ? 'h-11 px-6 text-sm' : 'h-9 px-4 text-sm',
        variant === 'primary' && 'bg-primary text-on-primary hover:bg-primary-hover',
        variant === 'violet' && 'bg-violet text-on-primary hover:opacity-90',
        variant === 'secondary' && 'border border-line bg-surface text-ink-strong hover:bg-surface-soft',
        variant === 'ghost' && 'text-ink hover:bg-surface-soft',
        variant === 'danger' && 'bg-danger text-white hover:opacity-90',
        className,
      )}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
});

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; dot?: boolean; active?: boolean; size?: number }
>(function IconButton({ label, dot, active, size = 52, className, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className={clsx(
        'relative inline-flex shrink-0 items-center justify-center rounded-full border bg-surface text-ink-muted transition-colors hover:bg-surface-soft dark:text-[#cdd1d6]',
        active ? 'border-[3px] border-[#5088ff] dark:border-primary' : 'border-line',
        className,
      )}
      {...props}
    >
      {children}
      {dot && (
        <span className="absolute right-[13px] top-[13px] h-2 w-2 rounded-full bg-danger ring-2 ring-surface" aria-hidden />
      )}
    </button>
  );
});

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="progressbar"
      aria-label="Loading"
      className={clsx(
        'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
        className ?? 'h-5 w-5',
      )}
    />
  );
}

export function Avatar({
  src,
  name,
  size = 48,
  className,
  ring,
}: {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return src ? (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      style={{ width: size, height: size }}
      className={clsx('shrink-0 rounded-full object-cover', ring && 'ring-[1.5px] ring-surface', className)}
    />
  ) : (
    <span
      role="img"
      aria-label={name}
      style={{ width: size, height: size, fontSize: Math.max(9, size * 0.38) }}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary-track font-medium text-primary',
        ring && 'ring-[1.5px] ring-surface',
        className,
      )}
    >
      {initials}
    </span>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search',
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label
      className={clsx(
        'flex h-[38px] items-center gap-3 rounded-[19px] border-[0.6px] border-[var(--search-border)] bg-subtle px-4',
        className,
      )}
    >
      <SearchNormal1 size={19} className="shrink-0 text-[#5b5b5b] dark:text-[#cdd1d6]" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full bg-transparent text-xs text-ink-strong outline-none placeholder:text-[#5b5b5b]/50 dark:placeholder:text-ink-muted"
        {...props}
      />
    </label>
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const e = toAppError(error);
  return (
    <div role="alert" className={clsx('flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center', className)}>
      <p className="text-sm text-ink-strong">{e.message}</p>
      {onRetry && (
        <Button size="md" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={clsx('flex flex-col items-center gap-2 rounded-card p-6 text-center', className)}>
      <p className="text-base font-medium text-ink-strong">{title}</p>
      {children && <div className="text-sm text-ink-muted">{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-card bg-surface-soft', className)} aria-hidden />;
}

export function QueryState<T>({
  query,
  children,
  loading,
  empty,
  isEmpty,
}: {
  query: { data: T | undefined; isLoading: boolean; error: unknown; refetch: () => unknown };
  children: (data: T) => ReactNode;
  loading?: ReactNode;
  empty?: ReactNode;
  isEmpty?: (data: T) => boolean;
}) {
  if (query.isLoading)
    return (
      <>
        {loading ?? (
          <div className="flex justify-center p-8 text-primary">
            <Spinner />
          </div>
        )}
      </>
    );
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data === undefined) return null;
  if (isEmpty?.(query.data) && empty) return <>{empty}</>;
  return <>{children(query.data)}</>;
}
