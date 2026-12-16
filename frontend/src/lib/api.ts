import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { getEnv } from './env';
import { AppError, networkError, toAppError } from './errors';

const env = getEnv();

export const api = axios.create({
  baseURL: `${env.VITE_SUPABASE_URL.replace(/\/$/, '')}/rest/v1`,
  timeout: 20_000,
  headers: {
    apikey: env.VITE_SUPABASE_ANON_KEY,
    Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(fromAxiosError(error)),
);

export function fromAxiosError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof AxiosError) {
    if (!error.response) return networkError(error);
    const body = error.response.data as unknown;
    if (body && typeof body === 'object') return toAppError(body);
    return new AppError(`Request failed (${error.response.status}).`, String(error.response.status), undefined, error);
  }
  return toAppError(error);
}

export type Query = Record<string, string | number | boolean | undefined>;

function preferFor(params: Query) {
  return { Prefer: params.select ? 'return=representation' : 'return=minimal' };
}

export async function getRows<T>(table: string, params: Query = {}, config: AxiosRequestConfig = {}): Promise<T[]> {
  const res = await api.get<T[]>(`/${table}`, { ...config, params });
  return res.data;
}

export async function getOne<T>(table: string, params: Query = {}): Promise<T | null> {
  const rows = await getRows<T>(table, { ...params, limit: 1 });
  return rows[0] ?? null;
}

export async function postRows<T = unknown>(table: string, body: unknown, params: Query = {}): Promise<T[]> {
  const res = await api.post<T[]>(`/${table}`, body, { params, headers: preferFor(params) });
  return Array.isArray(res.data) ? res.data : [];
}

export async function patchRows<T = unknown>(table: string, params: Query, body: unknown): Promise<T[]> {
  const res = await api.patch<T[]>(`/${table}`, body, { params, headers: preferFor(params) });
  return Array.isArray(res.data) ? res.data : [];
}

export async function deleteRows<T = unknown>(table: string, params: Query): Promise<T[]> {
  const res = await api.delete<T[]>(`/${table}`, { params, headers: preferFor(params) });
  return Array.isArray(res.data) ? res.data : [];
}
