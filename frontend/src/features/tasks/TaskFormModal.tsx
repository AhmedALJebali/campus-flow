import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/overlay';
import { DatePicker } from '@/components/ui/DatePicker';
import { Field, Select, TextArea, TextInput } from '@/components/ui/form';
import { Button } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { useDisplayPrefs } from '@/app/prefs';
import { useCreateTask, useUpdateTask } from '@/data/tasks';
import { useCourses } from '@/data/courses';
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, TASK_STATUSES, type Priority, type Task, type TaskStatus } from '@/data/types';
import { fieldErrors } from '@/lib/formErrors';
import { toDay, zonedToUtc } from '@/lib/tz';

export function TaskFormModal({
  task,
  defaultCourseId,
  onClose,
}: {
  task?: Task;
  defaultCourseId?: string;
  onClose: () => void;
}) {
  const prefs = useDisplayPrefs();
  const tz = prefs.timeZone;
  const today = toDay(new Date(), tz);
  const create = useCreateTask();
  const update = useUpdateTask();
  const courses = useCourses();
  const toast = useToast();
  const titleRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [courseId, setCourseId] = useState(task?.courseId ?? defaultCourseId ?? '');
  const [due, setDue] = useState<string | null>(task?.dueAt ? toDay(task.dueAt, tz) : null);
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'todo');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string>();
  const busy = create.isPending || update.isPending;

  useEffect(() => {
    const id = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setGeneral(undefined);
    const input = {
      title,
      description: description || null,
      courseId: courseId || null,
      dueAt: due ? zonedToUtc(due, '23:59', tz).toISOString() : null,
      priority,
      status,
    };
    try {
      if (task) {
        await update.mutateAsync({ id: task.id, patch: input });
        toast.notify('Task updated');
      } else {
        const created = await create.mutateAsync(input);
        toast.notify(`Task "${created.title}" created`);
      }
      onClose();
    } catch (err) {
      const r = fieldErrors(err, { due_at: 'dueAt', course_id: 'courseId' });
      setErrors(r.fields);
      setGeneral(r.general);
    }
  };

  return (
    <Modal open onClose={onClose} title={task ? 'Edit task' : 'Add a task'} width={560}>
      <form onSubmit={submit} className="grid gap-5" noValidate>
        <Field label="Title" error={errors.title}>
          {(p) => <TextInput {...p} ref={titleRef} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />}
        </Field>
        <Field label="Description" error={errors.description}>
          {(p) => <TextArea {...p} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        <Field label="Course" error={errors.courseId}>
          {(p) => (
            <Select {...p} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">No course</option>
              {(courses.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority" error={errors.priority}>
            {(p) => (
              <Select {...p} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {PRIORITIES.map((v) => (
                  <option key={v} value={v}>
                    {PRIORITY_LABEL[v]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Status" error={errors.status}>
            {(p) => (
              <Select {...p} value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                {TASK_STATUSES.map((v) => (
                  <option key={v} value={v}>
                    {STATUS_LABEL[v]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <fieldset>
          <legend className="mb-3 text-sm font-semibold text-ink-strong">Due date</legend>
          <DatePicker
            value={due}
            onChange={(d) => setDue(d)}
            today={today}
            locale={prefs.locale}
            invalid={!!errors.dueAt}
            placeholder="No due date"
          />
          {due && (
            <button type="button" className="mt-2 text-xs text-ink-muted underline" onClick={() => setDue(null)}>
              Clear due date
            </button>
          )}
          {errors.dueAt && (
            <p role="alert" className="mt-1 text-xs text-danger">
              {errors.dueAt}
            </p>
          )}
        </fieldset>
        {general && (
          <p role="alert" className="text-sm text-danger">
            {general}
          </p>
        )}
        <div className="flex gap-3">
          <Button type="submit" loading={busy}>
            {task ? 'Save Changes' : 'Add Task'}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function CreateTaskModal({ onClose, defaultCourseId }: { onClose: () => void; defaultCourseId?: string }) {
  return <TaskFormModal onClose={onClose} defaultCourseId={defaultCourseId} />;
}
