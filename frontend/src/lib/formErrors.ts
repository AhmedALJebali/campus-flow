import { ZodError } from 'zod';
import { toAppError } from './errors';

export function fieldErrors(
  err: unknown,
  map: Record<string, string> = {},
): { fields: Record<string, string>; general?: string } {
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = String(issue.path[0] ?? '_');
      fields[map[key] ?? key] ??= issue.message;
    }
    return { fields };
  }
  const e = toAppError(err);
  if (e.field) return { fields: { [map[e.field] ?? e.field]: e.message } };
  return { fields: {}, general: e.message };
}
