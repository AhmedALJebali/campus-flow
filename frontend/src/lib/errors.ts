export class AppError extends Error {
  constructor(
    message: string,
    readonly code: string = 'unknown',
    readonly field?: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

interface PostgrestLikeError {
  message?: string;
  code?: string;
  hint?: string | null;
  details?: string | null;
  statusCode?: string | number;
  error?: string;
}

const FRIENDLY: Record<string, string> = {
  '23505': 'That already exists.',
  '23503': 'A related record is missing or still in use.',
  '23514': 'Some values are not allowed.',
  '42501': 'This action is not permitted.',
  PGRST116: 'The record could not be found.',
  P0002: 'The record could not be found.',
};

const NETWORK_MESSAGE = /failed to fetch|networkerror|network error|load failed|fetch failed|network request failed/i;

export function networkError(cause: unknown) {
  return new AppError('Cannot reach the server. Check your connection and retry.', 'network', undefined, cause);
}

export function toAppError(err: unknown, fallback = 'Something went wrong. Please try again.'): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof TypeError && NETWORK_MESSAGE.test(err.message)) return networkError(err);
  if (err && typeof err === 'object') {
    const e = err as PostgrestLikeError;

    if (!e.code && typeof e.message === 'string' && NETWORK_MESSAGE.test(e.message)) return networkError(err);
    const code = String(e.code ?? e.statusCode ?? 'unknown');
    const field = e.hint && /^[a-z_]+$/.test(e.hint) ? e.hint : undefined;

    if (field && e.message) return new AppError(e.message, code, field, err);
    if (FRIENDLY[code]) return new AppError(FRIENDLY[code]!, code, undefined, err);
    if (e.message) return new AppError(e.message, code, undefined, err);
  }
  if (err instanceof Error) return new AppError(err.message || fallback, 'unknown', undefined, err);
  return new AppError(fallback, 'unknown', undefined, err);
}
