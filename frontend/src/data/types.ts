import type { Database } from '@/lib/database.types';

type Tables = Database['public']['Tables'];
type Views = Database['public']['Views'];

export const TASK_STATUSES = ['todo', 'in_progress', 'completed'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  completed: 'Completed',
};
export const PRIORITY_LABEL: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High' };

export interface Task {
  id: string;
  taskNumber: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueAt: string | null;
  courseId: string | null;
  courseName: string | null;
  courseCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TaskRow = Tables['tasks']['Row'] & { course: { name: string; code: string } | null };

export function mapTask(r: TaskRow): Task {
  return {
    id: r.id,
    taskNumber: r.task_number,
    title: r.title,
    description: r.description,

    status: (TASK_STATUSES as readonly string[]).includes(r.status) ? (r.status as TaskStatus) : 'in_progress',
    priority: (PRIORITIES as readonly string[]).includes(r.priority) ? (r.priority as Priority) : 'high',
    dueAt: r.due_at,
    courseId: r.course_id,
    courseName: r.course?.name ?? null,
    courseCode: r.course?.code ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export type CourseRow = Tables['courses']['Row'];

export interface Course {
  id: string;
  name: string;
  code: string;
  instructor: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export function mapCourse(r: CourseRow): Course {
  return {
    id: r.id,
    name: r.name,
    code: r.code,
    instructor: r.instructor,
    description: r.description,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const LANGUAGES = ['en', 'ar', 'fr', 'es', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Settings = Omit<Tables['workspace_settings']['Row'], 'time_format' | 'language'> & {
  time_format: '24h' | '12h';
  language: Language;
};

export interface Member {
  id: string;
  fullName: string;
  username: string;
  email: string | null;
  jobTitle: string;
  bio: string | null;
  avatarUrl: string | null;
}

export function mapMember(r: Views['member_overview']['Row']): Member {
  return {
    id: r.id ?? '',
    fullName: r.full_name ?? '',
    username: r.username ?? '',
    email: r.email,
    jobTitle: r.job_title ?? '',
    bio: r.bio,
    avatarUrl: r.avatar_url,
  };
}
