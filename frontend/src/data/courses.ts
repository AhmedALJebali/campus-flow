import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteRows, getOne, getRows, patchRows, postRows } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { qk } from './keys';
import { CourseInputSchema, type CourseInput } from './schemas';
import { invalidateTaskData } from './tasks';
import { mapCourse, type Course, type CourseRow } from './types';

export async function fetchCourses(): Promise<Course[]> {
  const rows = await getRows<CourseRow>('courses', { select: '*', order: 'name.asc' });
  return rows.map(mapCourse);
}

export function useCourses() {
  return useQuery({ queryKey: qk.courses.list(), queryFn: fetchCourses, staleTime: 15_000 });
}

export async function fetchCourse(id: string): Promise<Course | null> {
  const row = await getOne<CourseRow>('courses', { select: '*', id: `eq.${id}` });
  return row ? mapCourse(row) : null;
}

export function useCourse(id: string | undefined) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.courses.byId(id ?? ''),
    queryFn: () => fetchCourse(id!),
    enabled: !!id,
    initialData: () => qc.getQueryData<Course[]>(qk.courses.list())?.find((c) => c.id === id),
    initialDataUpdatedAt: () => qc.getQueryState(qk.courses.list())?.dataUpdatedAt,
  });
}

function toRow(input: CourseInput) {
  const v = CourseInputSchema.parse(input);
  return { name: v.name, code: v.code, instructor: v.instructor, description: v.description || null };
}

function duplicateCode(err: unknown): never {
  if (err instanceof AppError && err.code === '23505') {
    throw new AppError('A course with this code already exists.', '23505', 'code', err);
  }
  throw err;
}

export async function createCourse(input: CourseInput): Promise<Course> {
  const rows = await postRows<CourseRow>('courses', toRow(input), { select: '*' }).catch(duplicateCode);
  const row = rows[0];
  if (!row) throw new AppError('The course was not saved.', 'unknown');
  return mapCourse(row);
}

export async function updateCourse(id: string, input: CourseInput): Promise<Course> {
  const rows = await patchRows<CourseRow>('courses', { id: `eq.${id}`, select: '*' }, toRow(input)).catch(duplicateCode);
  const row = rows[0];
  if (!row) throw new AppError('This course no longer exists.', 'not_found');
  return mapCourse(row);
}

export async function deleteCourse(id: string): Promise<void> {
  const rows = await deleteRows<{ id: string }>('courses', { id: `eq.${id}`, select: 'id' });
  if (rows.length === 0) throw new AppError('This course no longer exists.', 'not_found');
}

function useInvalidateCourses() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: qk.courses.all }), invalidateTaskData(qc)]);
}

export function useCreateCourse() {
  const invalidate = useInvalidateCourses();
  return useMutation({ mutationFn: createCourse, onSuccess: invalidate });
}

export function useUpdateCourse() {
  const invalidate = useInvalidateCourses();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CourseInput }) => updateCourse(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteCourse,

    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: qk.courses.byId(id) });
      return Promise.all([qc.invalidateQueries({ queryKey: qk.courses.list() }), invalidateTaskData(qc)]);
    },
  });
}
