import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Add, ArrowDown2, ArrowUp2, Edit2, Trash } from 'iconsax-react';
import { TopBar } from '@/components/layout/AppShell';
import { Button, EmptyState, QueryState, SearchInput, Skeleton } from '@/components/ui/primitives';
import { ConfirmDialog } from '@/components/ui/overlay';
import { useToast } from '@/components/ui/toast';
import { useCourses, useDeleteCourse } from '@/data/courses';
import { useTasks } from '@/data/tasks';
import type { Course } from '@/data/types';
import { CourseFormModal } from './CourseFormModal';

type SortKey = 'code' | 'name' | 'instructor' | 'tasks';

export default function CoursesPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const query = useCourses();
  const tasks = useTasks();
  const del = useDeleteCourse();
  const toast = useToast();
  const [editing, setEditing] = useState<Course | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);

  const q = params.get('q') ?? '';
  const sort = (params.get('sort') ?? 'code') as SortKey;
  const dir = params.get('dir') === 'desc' ? 'desc' : 'asc';

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const taskCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tasks.data ?? []) if (t.courseId) counts.set(t.courseId, (counts.get(t.courseId) ?? 0) + 1);
    return counts;
  }, [tasks.data]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = (query.data ?? []).filter(
      (c) =>
        !term ||
        c.name.toLowerCase().includes(term) ||
        c.code.toLowerCase().includes(term) ||
        c.instructor.toLowerCase().includes(term),
    );
    const cmp: Record<SortKey, (a: Course, b: Course) => number> = {
      code: (a, b) => a.code.localeCompare(b.code),
      name: (a, b) => a.name.localeCompare(b.name),
      instructor: (a, b) => a.instructor.localeCompare(b.instructor),
      tasks: (a, b) => (taskCount.get(a.id) ?? 0) - (taskCount.get(b.id) ?? 0) || a.code.localeCompare(b.code),
    };
    list.sort(cmp[sort]);
    if (dir === 'desc') list.reverse();
    return list;
  }, [query.data, q, sort, dir, taskCount]);

  const confirmDelete = () => {
    if (!deleting) return;
    del.mutate(deleting.id, {
      onSuccess: () => {
        toast.notify(`Course ${deleting.code} deleted`);
        setDeleting(null);
      },
      onError: (e) => toast.error(e),
    });
  };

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
          onClick={() => update({ sort: k, dir: sort === k && dir === 'asc' ? 'desc' : 'asc' })}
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
            placeholder="Search courses"
            className="w-full max-w-[258px]"
          />
        }
      />
      <div className="px-4 pb-10 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6">
          <h1 className="text-[32px] font-semibold tracking-[-0.004em] text-ink-strong">Courses</h1>
          <Button onClick={() => setEditing('new')}>
            <Add size={20} aria-hidden />
            Add Course
          </Button>
        </div>

        <div className="mt-6 overflow-x-auto rounded-[14px] border-[0.3px] border-[#b9b9b9] bg-surface">
          <QueryState query={query} loading={<Skeleton className="h-[400px]" />}>
            {() =>
              filtered.length === 0 ? (
                <EmptyState title={q ? 'No courses match your search' : 'No courses yet'} className="py-16">
                  {q ? 'Try a different name, code or instructor.' : 'Add your first course to get started.'}
                </EmptyState>
              ) : (
                <table className="w-full min-w-[800px] border-collapse">
                  <caption className="sr-only">Courses</caption>
                  <thead>
                    <tr className="h-[50px] border-b-[0.6px] border-line-strong bg-[#fcfdfd] dark:bg-[#0f0f0f]">
                      <Header k="code" className="pl-[30px]">
                        Code
                      </Header>
                      <Header k="name">Course Name</Header>
                      <Header k="instructor">Instructor</Header>
                      <Header k="tasks">Tasks</Header>
                      <Header k={null} className="pr-[30px] text-right">
                        Actions
                      </Header>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => (
                      <tr
                        key={c.id}
                        onClick={() => navigate(`/courses/${c.id}`)}
                        className="h-[77px] cursor-pointer border-b-[0.4px] border-[#979797]/60 text-sm text-ink-table/90 last:border-b-0 hover:bg-surface-soft"
                      >
                        <td className="pl-[30px] pr-4 font-semibold text-ink-black">{c.code}</td>
                        <td className="px-4">
                          <a
                            href={`/courses/${c.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/courses/${c.id}`);
                            }}
                            className="text-ink-black hover:text-primary"
                          >
                            {c.name}
                          </a>
                        </td>
                        <td className="px-4">{c.instructor}</td>
                        <td className="px-4">{tasks.data ? (taskCount.get(c.id) ?? 0) : '–'}</td>
                        <td className="pr-[30px] text-right">
                          <div className="inline-flex gap-1" onClick={(e) => e.stopPropagation()} role="presentation">
                            <button
                              type="button"
                              aria-label={`Edit ${c.code}`}
                              title="Edit"
                              onClick={() => setEditing(c)}
                              className="rounded-full p-2 text-ink-muted hover:bg-surface hover:text-primary"
                            >
                              <Edit2 size={18} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${c.code}`}
                              title="Delete"
                              onClick={() => setDeleting(c)}
                              className="rounded-full p-2 text-ink-muted hover:bg-surface hover:text-danger"
                            >
                              <Trash size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            }
          </QueryState>
        </div>
        {query.data && (
          <p className="mt-4 text-sm text-ink-muted" aria-live="polite">
            Showing {filtered.length} of {query.data.length} courses
          </p>
        )}
      </div>

      {editing && <CourseFormModal course={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        title="Delete course?"
        message={
          deleting && (
            <>
              <strong>
                {deleting.code} · {deleting.name}
              </strong>{' '}
              will be deleted. Its {taskCount.get(deleting.id) ?? 0} task(s) are kept without a course.
            </>
          )
        }
        busy={del.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
