import { useQuery } from '@tanstack/react-query';
import { getOne } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { qk } from './keys';
import type { Settings } from './types';

export async function fetchSettings(): Promise<Settings> {
  const row = await getOne<Settings>('workspace_settings', { select: '*' });
  if (!row) throw new AppError('Workspace settings are missing.', 'not_found');
  return row;
}

export function useSettings() {
  return useQuery({ queryKey: qk.settings, queryFn: fetchSettings, staleTime: 60_000 });
}
