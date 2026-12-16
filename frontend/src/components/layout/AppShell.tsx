import { Suspense, lazy, useState, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft2, HambergerMenu } from 'iconsax-react';
import clsx from 'clsx';
import { Logo, Sidebar } from './Sidebar';
import { HeaderActions } from './HeaderActions';
import { ErrorState, Spinner } from '@/components/ui/primitives';
import { useSettings } from '@/data/settings';

const CreateTaskModal = lazy(() => import('@/features/tasks/TaskFormModal'));

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const settings = useSettings();

  const closeParam = (...keys: string[]) => {
    const next = new URLSearchParams(params);
    keys.forEach((k) => next.delete(k));
    setParams(next, { replace: true });
  };

  return (
    <div className="min-h-full bg-page lg:pl-[252px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] overflow-y-auto border-r border-line lg:block">
        <Sidebar />
      </aside>

      <div className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface px-4 lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Open navigation"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink"
          >
            <HambergerMenu size={22} />
          </button>
          <Logo />
        </div>
        <HeaderActions className="origin-right scale-[0.77] sm:scale-100" />
      </div>
      {navOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/30" onClick={() => setNavOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-[252px] overflow-y-auto shadow-dropdown">
            <Sidebar onNavigate={() => setNavOpen(false)} />
          </div>
        </div>
      )}

      <main id="main" className="min-w-0">
        {settings.isLoading ? (
          <div className="flex h-[60vh] items-center justify-center text-primary">
            <Spinner />
          </div>
        ) : settings.error ? (
          <div className="p-8">
            <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="flex h-[60vh] items-center justify-center text-primary">
                <Spinner />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        )}
      </main>

      <Suspense fallback={null}>
        {params.get('create') === 'task' && (
          <CreateTaskModal onClose={() => closeParam('create', 'course')} defaultCourseId={params.get('course') ?? undefined} />
        )}
      </Suspense>
    </div>
  );
}

export function BackButton({ className }: { className?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <button
      type="button"
      aria-label="Go back"
      onClick={() => (location.key !== 'default' ? navigate(-1) : navigate('/'))}
      className={clsx('flex h-8 w-8 items-center justify-center rounded-full text-ink-strong hover:bg-surface-soft', className)}
    >
      <ArrowLeft2 size={20} />
    </button>
  );
}

export function PageHeader({
  title,
  children,
  actions = true,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  actions?: boolean;
  className?: string;
}) {
  return (
    <header className={clsx('bg-surface px-4 pb-6 pt-6 sm:px-8 lg:pt-8', className)}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <BackButton className="-ml-2" />
          <h1 className="truncate text-2xl font-semibold tracking-[-0.03em] text-ink-strong sm:text-[28px]">{title}</h1>
        </div>
        {actions && <HeaderActions className="hidden lg:flex" />}
      </div>
      {children}
    </header>
  );
}

export function TopBar({ search, className }: { search?: ReactNode; className?: string }) {
  return (
    <header
      className={clsx('flex items-center justify-between gap-4 bg-surface px-4 py-4 sm:px-8 lg:h-[87px] lg:py-0', className)}
    >
      <div className="flex min-w-0 flex-1 items-center gap-6">
        <BackButton className="hidden lg:flex" />
        {search}
      </div>
      <HeaderActions className="hidden lg:flex" />
    </header>
  );
}
