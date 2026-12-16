import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, Skeleton } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/badges';
import { useCourses } from '@/data/courses';
import { useTasks } from '@/data/tasks';
import type { Task } from '@/data/types';
import { formatAgo, formatDate, type DisplayPrefs } from '@/lib/format';

const LIST_SIZE = 5;

export function DashboardOverview({ prefs, now }: { prefs: DisplayPrefs; now: Date }) {
  const tasks = useTasks();
  const courses = useCourses();

  const view = useMemo(() => {
    const list = tasks.data ?? [];
    const nowIso = now.toISOString();
    return {
      todo: list.filter((t) => t.status === 'todo').length,
      inProgress: list.filter((t) => t.status === 'in_progress').length,
      completed: list.filter((t) => t.status === 'completed').length,
      deadlines: list
        .filter((t) => t.status !== 'completed' && t.dueAt && t.dueAt >= nowIso)
        .sort((a, b) => a.dueAt!.localeCompare(b.dueAt!))
        .slice(0, LIST_SIZE),
      recent: [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, LIST_SIZE),
    };
  }, [tasks.data, now]);

  if (tasks.isLoading || courses.isLoading) return <Skeleton className="mt-8 h-[420px]" />;
  if (tasks.error || courses.error) {
    return (
      <ErrorState
        error={tasks.error ?? courses.error}
        onRetry={() => void Promise.all([tasks.refetch(), courses.refetch()])}
        className="mt-8"
      />
    );
  }

  const tiles = [
    { label: 'Courses', value: courses.data?.length ?? 0, to: '/courses' },
    { label: 'Tasks', value: tasks.data?.length ?? 0, to: '/tasks' },
    { label: 'To Do', value: view.todo, to: '/tasks?status=todo' },
    { label: 'In Progress', value: view.inProgress, to: '/tasks?status=in_progress' },
    { label: 'Completed', value: view.completed, to: '/tasks?status=completed' },
  ];

  return (
    <section aria-label="Overview" className="mt-8">
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link to={t.to} className="block rounded-card bg-surface p-4 hover:bg-surface-soft">
              <span className="block text-[28px] font-semibold leading-8 text-ink">{t.value}</span>
              <span className="mt-1 block text-sm text-ink-muted">{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <TaskList
          id="deadlines-title"
          title="Upcoming Deadlines"
          tasks={view.deadlines}
          empty="No upcoming deadlines."
          meta={(t) => `Due ${formatDate(t.dueAt!, prefs)}`}
        />
        <TaskList
          id="recent-title"
          title="Recently Updated"
          tasks={view.recent}
          empty="No tasks yet."
          meta={(t) => `Updated ${formatAgo(t.updatedAt, now)}`}
        />
      </div>
    </section>
  );
}

function TaskList({
  id,
  title,
  tasks,
  empty,
  meta,
}: {
  id: string;
  title: string;
  tasks: Task[];
  empty: string;
  meta: (t: Task) => string;
}) {
  return (
    <section aria-labelledby={id} className="rounded-card bg-surface p-5">
      <h3 id={id} className="text-base font-semibold leading-[18px] text-ink">
        {title}
      </h3>
      {tasks.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {tasks.map((t) => (
            <li key={t.id}>
              <Link to={`/tasks/${t.taskNumber}`} className="flex items-center gap-3 py-3 hover:text-primary">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink-strong">{t.title}</span>
                  <span className="block text-xs text-ink-muted">
                    {t.courseCode ? `${t.courseCode} · ` : ''}
                    {meta(t)}
                  </span>
                </span>
                <StatusBadge status={t.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
