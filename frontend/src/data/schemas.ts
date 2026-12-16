import { z } from 'zod';
import { PRIORITIES, TASK_STATUSES } from './types';

const trimmed = (max: number, label: string) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} must be at most ${max} characters`);

const isoOrNull = z.string().datetime({ offset: true, message: 'Invalid date' }).nullable().optional();

const TaskFields = z.object({
  title: trimmed(200, 'Title'),
  description: z.string().trim().max(5000, 'Description is too long').nullable().optional(),
  courseId: z.guid().nullable().optional(),
  dueAt: isoOrNull,
  priority: z.enum(PRIORITIES),
  status: z.enum(TASK_STATUSES),
});

export const TaskInputSchema = TaskFields.extend({
  priority: TaskFields.shape.priority.default('medium'),
  status: TaskFields.shape.status.default('todo'),
});
export type TaskInput = z.input<typeof TaskInputSchema>;

export const TaskPatchSchema = TaskFields.partial();
export type TaskPatch = z.input<typeof TaskPatchSchema>;

export const CourseInputSchema = z.object({
  name: trimmed(120, 'Course name'),
  code: trimmed(20, 'Course code'),
  instructor: trimmed(120, 'Instructor'),
  description: z.string().trim().max(2000, 'Description is too long').nullable().optional(),
});
export type CourseInput = z.input<typeof CourseInputSchema>;

export const ProfileInputSchema = z.object({
  full_name: trimmed(80, 'Name'),
  job_title: trimmed(80, 'Job title'),
  bio: z.string().trim().max(500, 'Bio must be at most 500 characters').nullable(),
});
export type ProfileInput = z.infer<typeof ProfileInputSchema>;
