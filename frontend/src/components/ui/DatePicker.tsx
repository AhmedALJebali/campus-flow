import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { ArrowLeft2, ArrowRight2, Calendar } from 'iconsax-react';
import { useDismiss } from './overlay';
import { addDays, addMonths, formatDay, monthStart, weekday } from '@/lib/tz';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function display(day: string | null, locale: string) {
  return day ? formatDay(day, locale, { month: '2-digit', day: '2-digit', year: 'numeric' }) : '';
}

export function DatePicker({
  id,
  value,
  end,
  onChange,
  range = false,
  today,
  locale,
  invalid,
  placeholder,
  min,
}: {
  id?: string;
  value: string | null;
  end?: string | null;
  onChange: (start: string | null, end: string | null) => void;
  range?: boolean;
  today: string;
  locale: string;
  invalid?: boolean;
  placeholder?: string;
  min?: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthStart(value ?? today));
  const [pendingStart, setPendingStart] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  useEffect(() => {
    if (open) {
      setMonth(monthStart(value ?? today));
      setPendingStart(null);
      requestAnimationFrame(() =>
        gridRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"],[data-today]')?.focus(),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const first = addDays(month, -weekday(month));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const label = range ? (value ? `${display(value, locale)} - ${display(end ?? value, locale)}` : '') : display(value, locale);

  const pick = (d: string) => {
    if (!range) {
      onChange(d, null);
      setOpen(false);
      return;
    }
    if (!pendingStart) {
      setPendingStart(d);
      onChange(d, d);
    } else {
      const [s, e] = d < pendingStart ? [d, pendingStart] : [pendingStart, d];
      onChange(s, e);
      setPendingStart(null);
      setOpen(false);
    }
  };

  const selStart = value;
  const selEnd = range ? (end ?? value) : value;

  return (
    <div ref={ref} className="relative w-full max-w-[290px]">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          'flex h-[29px] w-full items-center justify-between rounded border bg-[#f5f7fa] px-2 text-left font-[Poppins,Figtree,sans-serif] text-sm dark:bg-[#141414]',
          open ? 'border-primary shadow-focus' : invalid ? 'border-danger' : 'border-[#e5e7f0] dark:border-[#191c2a]',
          label ? 'text-ink-strong' : 'text-[#bdc0cc]',
        )}
      >
        {invalid && <span className="sr-only">Invalid date. </span>}
        <span className="truncate">{label || placeholder || (range ? 'MM/DD/YYYY - MM/DD/YYYY' : 'MM/DD/YYYY')}</span>
        <Calendar size={18} className="shrink-0 text-ink-strong" aria-hidden />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className="absolute left-0 top-9 z-40 w-[290px] rounded-lg bg-surface pb-2 shadow-popover"
        >
          <div className="flex items-center justify-between px-4 pb-3 pt-4 text-sm">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setMonth(addMonths(month, -1))}
              className="text-ink-strong"
            >
              <ArrowLeft2 size={18} />
            </button>
            <span className="font-medium text-ink-strong" aria-live="polite">
              {formatDay(month, locale, { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setMonth(addMonths(month, 1))}
              className="text-ink-strong"
            >
              <ArrowRight2 size={18} />
            </button>
          </div>
          <div className="mx-1 grid grid-cols-7 bg-[#f5f7fa] py-2 text-center text-sm text-[#424242] dark:bg-[#141414] dark:text-ink-muted">
            {WEEK.map((w, i) => (
              <span key={i} aria-hidden>
                {w}
              </span>
            ))}
          </div>
          <div ref={gridRef} className="mt-1 grid grid-cols-7 justify-items-center px-1">
            {cells.map((d) => {
              const inMonth = d.slice(0, 7) === month.slice(0, 7);
              const selected = !!selStart && d >= selStart && d <= (selEnd ?? selStart);
              const edge = d === selStart || d === selEnd;
              const disabled = !!min && d < min;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={disabled}
                  aria-pressed={edge}
                  data-today={d === today ? '' : undefined}
                  aria-label={formatDay(d, locale, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  onClick={() => pick(d)}
                  className={clsx(
                    'relative flex h-10 w-10 items-center justify-center rounded-lg text-sm disabled:cursor-not-allowed disabled:opacity-30',
                    edge
                      ? 'bg-primary text-white dark:text-[#0d0d0d]'
                      : selected
                        ? 'bg-[color-mix(in_srgb,var(--primary)_15%,transparent)] text-ink-strong'
                        : d === today
                          ? 'text-primary'
                          : inMonth
                            ? 'text-ink-strong hover:bg-surface-soft'
                            : 'text-[#a0a5b6]',
                  )}
                >
                  {Number(d.slice(8))}
                  {d === today && !edge && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-primary" aria-hidden />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
