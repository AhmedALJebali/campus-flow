import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { deleteRows, getOne, getRows, patchRows, postRows } from '@/lib/api';
import type { Database } from '@/lib/database.types';
import { AppError } from '@/lib/errors';
import { qk } from './keys';
import { TaskInputSchema, TaskPatchSchema, type TaskInput, type TaskPatch } from './schemas';
import { mapTask, type Task, type TaskRow } from './types';

const TASK_SELECT = '*,course:courses(name,code)';

export async function fetchTasks(): Promise<Task[]> {
  const rows = await getRows<TaskRow>('tasks', { select: TASK_SELECT, order: 'task_number.asc' });
  return rows.map(mapTask);
}

export function useTasks() {
  return useQuery({ queryKey: qk.tasks.list(), queryFn: fetchTasks, staleTime: 15_000 });
}

export async function fetchTaskByNumber(taskNumber: number): Promise<Task | null> {
  const row = await getOne<TaskRow>('tasks', { select: TASK_SELECT, task_number: `eq.${taskNumber}` });
  return row ? mapTask(row) : null;
}

export function useTask(taskNumber: number | null) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.tasks.byNumber(taskNumber ?? -1),
    queryFn: () => fetchTaskByNumber(taskNumber!),
    enabled: taskNumber !== null && Number.isFinite(taskNumber),
    initialData: () => qc.getQueryData<Task[]>(qk.tasks.list())?.find((t) => t.taskNumber === taskNumber),
    initialDataUpdatedAt: () => qc.getQueryState(qk.tasks.list())?.dataUpdatedAt,
  });
}

export function invalidateTaskData(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: qk.tasks.all });
}

type TaskValues = Database['public']['Tables']['tasks']['Update'];

function toRow(v: TaskPatch): TaskValues {
  const values: TaskValues = {};
  if (v.title !== undefined) values.title = v.title;
  if (v.description !== undefined) values.description = v.description || null;
  if (v.courseId !== undefined) values.course_id = v.courseId || null;
  if (v.dueAt !== undefined) values.due_at = v.dueAt;
  if (v.priority !== undefined) values.priority = v.priority;
  if (v.status !== undefined) values.status = v.status;
  return values;
}

export async function createTask(input: TaskInput): Promise<Task> {
  const v = TaskInputSchema.parse(input);
  const rows = await postRows<TaskRow>('tasks', toRow(v), { select: TASK_SELECT });
  const row = rows[0];
  if (!row) throw new AppError('The task was not saved.', 'unknown');
  return mapTask(row);
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: createTask, onSuccess: () => invalidateTaskData(qc) });
}

export async function updateTask(id: string, patch: TaskPatch): Promise<Task> {
  const v = TaskPatchSchema.parse(patch);
  const rows = await patchRows<TaskRow>('tasks', { id: `eq.${id}`, select: TASK_SELECT }, toRow(v));
  const row = rows[0];
  if (!row) throw new AppError('This task no longer exists.', 'not_found');
  return mapTask(row);
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: TaskPatch }) => updateTask(id, patch),
    onSuccess: () => invalidateTaskData(qc),
  });
}

export async function deleteTask(id: string): Promise<void> {
  const rows = await deleteRows<{ id: string }>('tasks', { id: `eq.${id}`, select: 'id' });
  if (rows.length === 0) throw new AppError('This task no longer exists.', 'not_found');
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteTask,

    onSuccess: (_data, id) => {
      const task = qc.getQueryData<Task[]>(qk.tasks.list())?.find((t) => t.id === id);
      if (task) qc.removeQueries({ queryKey: qk.tasks.byNumber(task.taskNumber) });
      return qc.invalidateQueries({ queryKey: qk.tasks.list() });
    },
  });
}
