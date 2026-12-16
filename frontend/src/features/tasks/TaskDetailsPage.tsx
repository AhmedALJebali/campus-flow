import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { Book1, Calendar, Edit2, Flag, Trash } from 'iconsax-react';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/badges';
import { ConfirmDialog } from '@/components/ui/overlay';
import { useToast } from '@/components/ui/toast';
import { useDeleteTask, useTask, useUpdateTask } from '@/data/tasks';
import { useDisplayPrefs } from '@/app/prefs';
import { formatDate } from '@/lib/format';
import { PRIORITY_LABEL, STATUS_LABEL, TASK_STATUSES, type Task, type TaskStatus } from '@/data/types';
import { TaskFormModal } from './TaskFormModal';

export default function TaskDetailsPage() {
  const { taskNumber } = useParams();
  const n = Number(taskNumber);
  const valid = Number.isInteger(n);
  const query = useTask(valid ? n : null);

  return (
    <div className="min-h-full bg-page-alt">
      <PageHeader title="Task Details" />
      <div className="px-4 py-8 sm:px-8">
        {!valid ? (
          <EmptyState title="This task was not found" className="bg-surface">
            <Link to="/tasks" className="text-primary underline">
              Back to Tasks
            </Link>
          </EmptyState>
        ) : query.isLoading ? (
          <Skeleton className="h-[420px] max-w-[720px]" />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data ? (
          <EmptyState title="This task was not found" className="bg-surface">
            It may have been deleted.{' '}
            <Link to="/tasks" className="text-primary underline">
              Back to Tasks
            </Link>
          </EmptyState>
        ) : (
          <Details task={query.data} />
        )}
      </div>
    </div>
  );
}

function Details({ task }: { task: Task }) {
  const prefs = useDisplayPrefs();
  const navigate = useNavigate();
  const update = useUpdateTask();
  const del = useDeleteTask();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const setStatus = (status: TaskStatus) =>
    update.mutate(
      { id: task.id, patch: { status } },
      {
        onSuccess: () => toast.notify(`Status changed to ${STATUS_LABEL[status]}`),
        onError: (e) => toast.error(e),
      },
    );

  const confirmDelete = async () => {
    try {
      await del.mutateAsync(task.id);
      toast.notify('Task deleted');
      navigate('/tasks', { replace: true });
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <article className="max-w-[720px] rounded-card bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[28px] font-semibold leading-[34px] text-ink-strong">{task.title}</h2>
          <div className="mt-3">
            <StatusBadge status={task.status} />
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Edit2 size={18} aria-hidden /> Edit
          </Button>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            <Trash size={18} aria-hidden /> Delete
          </Button>
        </div>
      </div>

      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="flex items-center gap-2 text-ink-muted">
            <Book1 size={18} aria-hidden /> Course
          </dt>
          <dd className="mt-1 text-ink-strong">
            {task.courseId ? (
              <Link to={`/courses/${task.courseId}`} className="text-link hover:underline">
                {task.courseCode} · {task.courseName}
              </Link>
            ) : (
              'No course'
            )}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 text-ink-muted">
            <Calendar size={18} aria-hidden /> Due date
          </dt>
          <dd className="mt-1 text-ink-strong">{task.dueAt ? formatDate(task.dueAt, prefs) : 'No due date'}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 text-ink-muted">
            <Flag size={18} aria-hidden /> Priority
          </dt>
          <dd className="mt-1 text-ink-strong">{PRIORITY_LABEL[task.priority]}</dd>
        </div>
      </dl>

      <section aria-labelledby="desc-title" className="mt-10">
        <h3 id="desc-title" className="text-[22px] font-semibold leading-6 text-ink-strong">
          Description
        </h3>
        {task.description ? (
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-ink-strong">{task.description}</p>
        ) : (
          <p className="mt-4 text-sm text-ink-muted">No description.</p>
        )}
      </section>

      <section aria-labelledby="status-title" className="mt-10">
        <h3 id="status-title" className="text-[22px] font-semibold leading-6 text-ink-strong">
          Update status
        </h3>
        <div className="mt-4 flex flex-wrap gap-3" role="group" aria-labelledby="status-title">
          {TASK_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={task.status === s}
              disabled={update.isPending}
              onClick={() => task.status !== s && setStatus(s)}
              className={clsx(
                'h-11 rounded-card border px-5 text-sm transition-colors disabled:opacity-60',
                task.status === s
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-line text-ink-strong hover:bg-surface-soft',
              )}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      </section>

      {editing && <TaskFormModal task={task} onClose={() => setEditing(false)} />}
      <ConfirmDialog
        open={deleting}
        title="Delete task?"
        message={
          <>
            <strong>{task.title}</strong> will be deleted.
          </>
        }
        busy={del.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={confirmDelete}
      />
    </article>
  );
}
