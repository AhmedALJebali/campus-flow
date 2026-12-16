import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/AppShell';

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="p-8 text-sm text-ink-secondary dark:text-[#cdd1d6]">
        This page does not exist.{' '}
        <Link to="/" className="text-primary underline">
          Back to the Dashboard
        </Link>
      </div>
    </>
  );
}
