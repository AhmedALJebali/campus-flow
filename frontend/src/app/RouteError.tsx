import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';

export function RouteError() {
  const error = useRouteError();
  console.error(error);
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unexpected error';
  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-page p-6 text-center">
      <h1 className="text-2xl font-semibold text-ink-strong">Something went wrong</h1>
      <p className="max-w-md text-sm text-ink-secondary dark:text-[#cdd1d6]">{message}</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-11 rounded-card bg-primary px-6 text-sm text-on-primary"
        >
          Reload
        </button>
        <Link to="/" className="flex h-11 items-center rounded-card border border-line px-6 text-sm text-ink-strong">
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
