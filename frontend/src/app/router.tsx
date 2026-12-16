import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { RouteError } from './RouteError';

const Dashboard = lazy(() => import('@/features/dashboard/DashboardPage'));
const Courses = lazy(() => import('@/features/courses/CoursesPage'));
const CourseDetails = lazy(() => import('@/features/courses/CourseDetailsPage'));
const Tasks = lazy(() => import('@/features/tasks/MyTasksPage'));
const TaskDetails = lazy(() => import('@/features/tasks/TaskDetailsPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const NotFound = lazy(() => import('./NotFound'));

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'courses', element: <Courses /> },
      { path: 'courses/:courseId', element: <CourseDetails /> },
      { path: 'tasks', element: <Tasks /> },
      { path: 'tasks/:taskNumber', element: <TaskDetails /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
