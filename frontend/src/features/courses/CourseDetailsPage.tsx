import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Add, Edit2, Teacher, Trash } from 'iconsax-react';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/badges';
import { ConfirmDialog } from '@/components/ui/overlay';
import { useToast } from '@/components/ui/toast';
import { useCourse, useDeleteCourse } from '@/data/courses';
import { useTasks } from '@/data/tasks';
import { useDisplayPrefs } from '@/app/prefs';
import { formatDate } from '@/lib/format';
import { PRIORITY_LABEL, type Course, type Task } from '@/data/types';
import { CourseFormModal } from './CourseFormModal';

export default function CourseDetailsPage() {
  const { courseId } = useParams();
  const query = useCourse(courseId);

  return (
    <div className="min-h-full bg-page-alt">
      <PageHeader title="Course Details" />
      <div className="px-4 py-8 sm:px-8">
        {query.isLoading ? (
          <div className="flex flex-col gap-8">
            <Skeleton className="h-[220px]" />
            <Skeleton className="h-[400px]" />
          </div>
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data ? (
          <EmptyState title="This course was not found" className="bg-surface">
            It may have been deleted.{' '}
            <Link to="/courses" className="text-primary underline">
              Back to Courses
            </Link>
          </EmptyState>
        ) : (
          <Details course={query.data} />
        )}
      </div>
    </div>
  );
}

function Details({ course }: { course: Course }) {
  const prefs = useDisplayPrefs();
  const navigate = useNavigate();
  const location = useLocation();
  const tasks = useTasks();
  const del = useDeleteCourse();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const courseTasks = useMemo(
    () =>
      (tasks.data ?? [])
        .filter((t) => t.courseId === course.id)
        .sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9') || a.taskNumber - b.taskNumber),
    [tasks.data, course.id],
  );
  const completed = courseTasks.filter((t) => t.status === 'completed').length;

  const addTask = () => {
    const params = new URLSearchParams(location.search);
    params.set('create', 'task');
    params.set('course', course.id);
    navigate({ pathname: location.pathname, search: params.toString() });
  };

  const confirmDelete = async () => {
    try {
      await del.mutateAsync(course.id);
      toast.notify(`Course ${course.code} deleted`);
      navigate('/courses', { replace: true });
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <article className="rounded-card bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary">{course.code}</p>
            <h2 className="mt-1 text-[28px] font-semibold leading-[34px] text-ink-strong">{course.name}</h2>
            <p className="mt-3 flex items-center gap-2 text-sm text-ink-secondary-2">
              <Teacher size={20} aria-hidden /> {course.instructor}
            </p>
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
        <section aria-labelledby="course-desc" className="mt-8">
          <h3 id="course-desc" className="text-[22px] font-semibold leading-6 text-ink-strong">
            Description
          </h3>
          {course.description ? (
            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-ink-strong">{course.description}</p>
          ) : (
            <p className="mt-4 text-sm text-ink-muted">No description.</p>
          )}
        </section>
      </article>

      <section aria-labelledby="course-tasks" className="rounded-card bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 id="course-tasks" className="text-[22px] font-semibold leading-6 text-ink-strong">
              Tasks
            </h3>
            {tasks.data && (
              <p className="mt-2 text-sm text-ink-muted">
                {courseTasks.length} task(s) · {completed} completed
              </p>
            )}
          </div>
          <Button onClick={addTask}>
            <Add size={20} aria-hidden /> Add Task
          </Button>
        </div>
        <div className="mt-6">
          {tasks.isLoading ? (
            <Skeleton className="h-[200px]" />
          ) : tasks.error ? (
            <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />
          ) : courseTasks.length === 0 ? (
            <EmptyState title="No tasks for this course yet">Add a task to start tracking work for {course.code}.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {courseTasks.map((t) => (
                <TaskRow key={t.id} task={t} due={t.dueAt ? formatDate(t.dueAt, prefs) : null} />
              ))}
            </ul>
          )}
        </div>
      </section>

      {editing && <CourseFormModal course={course} onClose={() => setEditing(false)} />}
      <ConfirmDialog
        open={deleting}
        title="Delete course?"
        message={
          <>
            <strong>
              {course.code} · {course.name}
            </strong>{' '}
            will be deleted. Its {courseTasks.length} task(s) are kept without a course.
          </>
        }
        busy={del.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function TaskRow({ task, due }: { task: Task; due: string | null }) {
  return (
    <li>
      <Link
        to={`/tasks/${task.taskNumber}`}
        className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-sm hover:bg-surface-soft sm:flex-nowrap sm:px-2"
      >
        <span className="min-w-0 flex-1 truncate text-ink-black">{task.title}</span>
        <span className="w-20 shrink-0 text-ink-table/90">{PRIORITY_LABEL[task.priority]}</span>
        <span className="w-36 shrink-0 text-ink-table/90">{due ? `Due ${due}` : 'No due date'}</span>
        <span className="shrink-0">
          <StatusBadge status={task.status} />
        </span>
      </Link>
    </li>
  );
}
