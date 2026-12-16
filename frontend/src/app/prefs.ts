import { useMemo } from 'react';
import { useSettings } from '@/data/settings';
import { localeFor, type DisplayPrefs } from '@/lib/format';

export function useDisplayPrefs(): DisplayPrefs {
  const { data } = useSettings();
  return useMemo(
    () => ({ timeZone: data?.timezone ?? 'UTC', locale: localeFor(data?.language ?? 'en') }),
    [data?.timezone, data?.language],
  );
}
