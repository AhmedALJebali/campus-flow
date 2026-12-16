import { useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Add, ArrowDown2, ArrowLeft2, ArrowRight2, ArrowUp2, RotateLeft } from 'iconsax-react';
import { TopBar } from '@/components/layout/AppShell';
import { Button, EmptyState, QueryState, SearchInput, Skeleton } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/badges';
import { useTasks } from '@/data/tasks';
import { useCourses } from '@/data/courses';
import { useDisplayPrefs } from '@/app/prefs';
import { formatDate } from '@/lib/format';
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, type Task } from '@/data/types';

const PAGE_SIZE = 9;
type SortKey = 'due' | 'priority';
const PRIORITY_RANK: Record<Task['priority'], number> = { low: 0, medium: 1, high: 2 };

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <label className="relative flex h-full items-center border-l-[0.3px] border-line-strong">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={clsx(
          'h-full w-full cursor-pointer appearance-none bg-transparent py-0 pl-6 pr-12 text-sm outline-none',
          value ? 'font-semibold text-primary' : 'text-ink-table',
        )}
      >
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <ArrowDown2 size={18} className="pointer-events-none absolute right-5 text-ink-table" aria-hidden />
    </label>
  );
}

export default function MyTasksPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const prefs = useDisplayPrefs();
  const query = useTasks();
  const courses = useCourses();

  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const priority = params.get('priority') ?? '';
  const course = params.get('course') ?? '';
  const sort = (params.get('sort') === 'priority' ? 'priority' : 'due') as SortKey;
  const dir = params.get('dir') === 'desc' ? 'desc' : 'asc';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);

  const update = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete('page');
    setParams(next, { replace: true });
  };

  const addTask = () => {
    const next = new URLSearchParams(location.search);
    next.set('create', 'task');
    navigate({ pathname: location.pathname, search: next.toString() });
  };

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = (query.data ?? []).filter((t) => {
      if (term && !t.title.toLowerCase().includes(term)) return false;
      if (status && t.status !== status) return false;
      if (priority && t.priority !== priority) return false;
      if (course && t.courseId !== course) return false;
      return true;
    });
    const byDue = (a: Task, b: Task) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9');
    const cmp: Record<SortKey, (a: Task, b: Task) => number> = {
      due: (a, b) => byDue(a, b) || a.taskNumber - b.taskNumber,
      priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byDue(a, b),
    };
    list.sort(cmp[sort]);
    if (dir === 'desc') list.reverse();
    return list;
  }, [query.data, q, status, priority, course, sort, dir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const anyFilter = !!(q || status || priority || course);

  const Header = ({ k, children, className }: { k: SortKey | null; children: string; className?: string }) => (
    <th
      scope="col"
      className={clsx('px-4 py-0 text-left text-sm font-normal uppercase text-ink-table/90', className)}
      aria-sort={k && sort === k ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      {k ? (
        <button
          type="button"
          className="inline-flex items-center gap-1 uppercase hover:text-primary"
          onClick={() => update({ sort: k, dir: sort === k && dir === 'asc' ? 'desc' : 'asc' }, false)}
        >
          {children}
          {sort === k && (dir === 'asc' ? <ArrowUp2 size={12} /> : <ArrowDown2 size={12} />)}
        </button>
      ) : (
        children
      )}
    </th>
  );

  return (
    <div className="min-h-full bg-subtle">
      <TopBar
        search={
          <SearchInput
            value={q}
            onChange={(v) => update({ q: v })}
            placeholder="Search by title"
            className="w-full max-w-[258px]"
          />
        }
      />
      <div className="px-4 pb-10 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6">
          <h1 className="text-[32px] font-semibold tracking-[-0.004em] text-ink-strong">Tasks</h1>
          <Button onClick={addTask}>
            <Add size={20} aria-hidden />
            Add Task
          </Button>
        </div>

        <div className="mt-4 flex h-auto flex-wrap items-stretch overflow-hidden rounded-card border-[0.6px] border-line-strong bg-[#f9f9fb] dark:bg-[#121212] xl:h-[70px] xl:w-fit xl:flex-nowrap">
          <span className="hidden items-center px-6 text-sm text-ink-table xl:flex">Filter By</span>
          <div className="h-[56px] w-1/2 xl:h-auto xl:w-auto">
            <FilterSelect
              label="Status filter"
              value={status}
              options={{ '': 'Status', ...STATUS_LABEL }}
              onChange={(v) => update({ status: v })}
            />
          </div>
          <div className="h-[56px] w-1/2 xl:h-auto xl:w-auto">
            <FilterSelect
              label="Priority filter"
              value={priority}
              options={{
                '': 'Priority',
                ...Object.fromEntries(PRIORITIES.map((p) => [p, PRIORITY_LABEL[p]])),
              }}
              onChange={(v) => update({ priority: v })}
            />
          </div>
          <div className="h-[56px] w-1/2 xl:h-auto xl:w-auto">
            <FilterSelect
              label="Course filter"
              value={course}
              options={{
                '': 'Course',
                ...Object.fromEntries((courses.data ?? []).map((c) => [c.id, c.code])),
              }}
              onChange={(v) => update({ course: v })}
            />
          </div>
          <button
            type="button"
            onClick={() => setParams({}, { replace: true })}
            disabled={!anyFilter}
            className="flex h-[56px] w-1/2 items-center justify-center gap-2 border-l-[0.3px] border-line-strong px-10 text-sm text-reset disabled:opacity-50 xl:h-auto xl:w-auto"
          >
            <RotateLeft size={18} aria-hidden />
            Reset Filter
          </button>
        </div>

        <div className="mt-6 overflow-x-auto rounded-[14px] border-[0.3px] border-[#b9b9b9] bg-surface">
          <QueryState query={query} loading={<Skeleton className="h-[600px]" />}>
            {() =>
              filtered.length === 0 ? (
                <EmptyState title={anyFilter ? 'No tasks match these filters' : 'No tasks yet'} className="py-16">
                  {anyFilter ? 'Try resetting the filters.' : 'Add your first task to get started.'}
                </EmptyState>
              ) : (
                <table className="w-full min-w-[760px] border-collapse">
                  <caption className="sr-only">Tasks</caption>
                  <thead>
                    <tr className="h-[50px] border-b-[0.6px] border-line-strong bg-[#fcfdfd] dark:bg-[#0f0f0f]">
                      <Header k={null} className="pl-[30px]">
                        Title
                      </Header>
                      <Header k={null}>Course</Header>
                      <Header k="due">Due Date</Header>
                      <Header k="priority">Priority</Header>
                      <Header k={null} className="text-center">
                        Status
                      </Header>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => navigate(`/tasks/${t.taskNumber}`)}
                        className="h-[77px] cursor-pointer border-b-[0.4px] border-[#979797]/60 text-sm text-ink-table/90 last:border-b-0 hover:bg-surface-soft"
                      >
                        <td className="pl-[30px] pr-4">
                          <a
                            href={`/tasks/${t.taskNumber}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/tasks/${t.taskNumber}`);
                            }}
                            className="text-ink-black hover:text-primary"
                          >
                            {t.title}
                          </a>
                        </td>
                        <td className="px-4" title={t.courseName ?? undefined}>
                          {t.courseCode ?? <span className="text-ink-muted">—</span>}
                        </td>
                        <td className="px-4">{t.dueAt ? formatDate(t.dueAt, prefs) : '—'}</td>
                        <td className="px-4">{PRIORITY_LABEL[t.priority]}</td>
                        <td className="px-4 text-center">
                          <StatusBadge status={t.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            }
          </QueryState>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-ink-muted">
          <p aria-live="polite">
            {filtered.length === 0
              ? 'Showing 0 of 0'
              : `Showing ${String((current - 1) * PAGE_SIZE + 1).padStart(2, '0')}-${String(Math.min(current * PAGE_SIZE, filtered.length)).padStart(2, '0')} of ${filtered.length}`}
          </p>
          <div className="flex h-[30px] overflow-hidden rounded-lg border-[0.6px] border-line-strong bg-[#fafbfd] dark:bg-[#101010]">
            <button
              type="button"
              aria-label="Previous page"
              disabled={current <= 1}
              onClick={() => update({ page: String(current - 1) }, false)}
              className="px-3 text-ink-strong disabled:opacity-40"
            >
              <ArrowLeft2 size={16} />
            </button>
            <span className="w-px bg-line-strong" aria-hidden />
            <button
              type="button"
              aria-label="Next page"
              disabled={current >= pages}
              onClick={() => update({ page: String(current + 1) }, false)}
              className="px-3 text-ink-strong disabled:opacity-40"
            >
              <ArrowRight2 size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
