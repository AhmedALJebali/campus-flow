import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { CloseCircle, Danger, TickCircle } from 'iconsax-react';
import { toAppError } from '@/lib/errors';

type Kind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: Kind;
  message: string;
}

const ToastContext = createContext<{
  notify: (message: string, kind?: Kind) => void;
  error: (err: unknown, fallback?: string) => void;
} | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const notify = useCallback(
    (message: string, kind: Kind = 'success') => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-3), { id, kind, message }]);
      window.setTimeout(() => dismiss(id), kind === 'error' ? 7000 : 3500);
    },
    [dismiss],
  );
  const error = useCallback(
    (err: unknown, fallback?: string) => {
      const e = toAppError(err, fallback);
      console.error(e.cause ?? e);
      notify(e.message, 'error');
    },
    [notify],
  );
  const value = useMemo(() => ({ notify, error }), [notify, error]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end"
        aria-live="polite"
        role="status"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={clsx(
              'pointer-events-auto flex max-w-sm items-start gap-3 rounded-card border px-4 py-3 text-sm shadow-dropdown',
              'border-line bg-surface text-ink-strong',
            )}
          >
            {t.kind === 'error' ? (
              <Danger size={20} className="shrink-0 text-danger" variant="Bold" />
            ) : (
              <TickCircle size={20} className="shrink-0 text-success" variant="Bold" />
            )}
            <p className="flex-1">{t.message}</p>
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-ink-muted hover:text-ink">
              <CloseCircle size={18} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
