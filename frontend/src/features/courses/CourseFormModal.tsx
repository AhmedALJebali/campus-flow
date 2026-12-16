import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/overlay';
import { Field, TextArea, TextInput } from '@/components/ui/form';
import { Button } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { useCreateCourse, useUpdateCourse } from '@/data/courses';
import type { Course } from '@/data/types';
import { fieldErrors } from '@/lib/formErrors';

export function CourseFormModal({
  course,
  onClose,
  onSaved,
}: {
  course?: Course;
  onClose: () => void;
  onSaved?: (course: Course) => void;
}) {
  const create = useCreateCourse();
  const update = useUpdateCourse();
  const toast = useToast();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(course?.name ?? '');
  const [code, setCode] = useState(course?.code ?? '');
  const [instructor, setInstructor] = useState(course?.instructor ?? '');
  const [description, setDescription] = useState(course?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string>();
  const busy = create.isPending || update.isPending;

  useEffect(() => {
    const id = requestAnimationFrame(() => nameRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setGeneral(undefined);
    const input = { name, code, instructor, description: description || null };
    try {
      const saved = course ? await update.mutateAsync({ id: course.id, input }) : await create.mutateAsync(input);
      toast.notify(course ? 'Course updated' : `Course ${saved.code} created`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      const r = fieldErrors(err);
      setErrors(r.fields);
      setGeneral(r.general);
    }
  };

  return (
    <Modal open onClose={onClose} title={course ? 'Edit course' : 'Add a course'} width={560}>
      <form onSubmit={submit} className="grid gap-5" noValidate>
        <Field label="Course name" error={errors.name}>
          {(p) => <TextInput {...p} ref={nameRef} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" error={errors.code}>
            {(p) => (
              <TextInput {...p} value={code} maxLength={20} placeholder="e.g. CS340" onChange={(e) => setCode(e.target.value)} />
            )}
          </Field>
          <Field label="Instructor" error={errors.instructor}>
            {(p) => <TextInput {...p} value={instructor} maxLength={120} onChange={(e) => setInstructor(e.target.value)} />}
          </Field>
        </div>
        <Field label="Description" error={errors.description}>
          {(p) => <TextArea {...p} value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        {general && (
          <p role="alert" className="text-sm text-danger">
            {general}
          </p>
        )}
        <div className="flex gap-3">
          <Button type="submit" loading={busy}>
            {course ? 'Save Changes' : 'Add Course'}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
