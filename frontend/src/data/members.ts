import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getOne, patchRows } from '@/lib/api';
import type { Database } from '@/lib/database.types';
import { AppError } from '@/lib/errors';
import { qk } from './keys';
import { ProfileInputSchema, type ProfileInput } from './schemas';
import { useSettings } from './settings';
import { mapMember, type Member } from './types';

type MemberOverviewRow = Database['public']['Views']['member_overview']['Row'];

export async function fetchMember(id: string): Promise<Member | null> {
  const row = await getOne<MemberOverviewRow>('member_overview', { select: '*', id: `eq.${id}` });
  return row ? mapMember(row) : null;
}

export function useOwner(): { owner: Member | undefined; isLoading: boolean; error: unknown } {
  const settings = useSettings();
  const ownerId = settings.data?.owner_member_id;
  const member = useQuery({
    queryKey: [...qk.owner, ownerId],
    queryFn: () => fetchMember(ownerId!),
    enabled: !!ownerId,
    staleTime: 60_000,
  });
  return {
    owner: member.data ?? undefined,
    isLoading: settings.isLoading || member.isLoading,
    error: settings.error ?? member.error,
  };
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ memberId, input }: { memberId: string; input: ProfileInput }) => {
      const values = ProfileInputSchema.parse(input);
      const rows = await patchRows<{ id: string }>('members', { id: `eq.${memberId}`, select: 'id' }, values);
      if (rows.length === 0) throw new AppError('Only your own profile can be edited.', '42501');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.owner }),
  });
}
