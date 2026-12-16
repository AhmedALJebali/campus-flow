import { z } from 'zod';

const EnvSchema = z.object({
  VITE_SUPABASE_URL: z.string().url('VITE_SUPABASE_URL must be a URL'),
  VITE_SUPABASE_ANON_KEY: z.string().min(20, 'VITE_SUPABASE_ANON_KEY is missing'),
});

export type Env = z.output<typeof EnvSchema>;

let cached: Env | undefined;

export function getEnv(): Env {
  return (cached ??= readEnv());
}

export function readEnv(source: Record<string, unknown> = import.meta.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `• ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}\nCopy .env.example to .env.local.`);
  }
  if (/service_role/.test(atobSafe(parsed.data.VITE_SUPABASE_ANON_KEY))) {
    throw new Error('Refusing to start: a service_role key was provided as VITE_SUPABASE_ANON_KEY.');
  }
  return parsed.data;
}

function atobSafe(jwt: string): string {
  try {
    const payload = jwt.split('.')[1] ?? '';
    return atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
  } catch {
    return '';
  }
}
