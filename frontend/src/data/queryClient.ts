import { QueryClient } from '@tanstack/react-query';
import { toAppError } from '@/lib/errors';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, err) => {
          const e = toAppError(err);

          if (['42501', 'PGRST116', 'P0002', '22023', '23514', 'validation'].includes(e.code)) return false;
          return count < 2;
        },
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
  });
}
