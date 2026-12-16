-- 0009 · Opening a direct conversation from the People screen.
-- Anonymous clients cannot insert conversations or participants directly
-- (that would let them create threads between arbitrary members). This
-- SECURITY DEFINER function only creates the owner ↔ member pair, and is
-- idempotent: it returns the existing conversation when there is one.

create or replace function public.start_conversation(p_member_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := app.owner_id();
  v_key   text;
  v_id    uuid;
begin
  if p_member_id is null or not exists (select 1 from public.members where id = p_member_id) then
    raise exception 'Member not found' using errcode = 'P0002', hint = 'member_id';
  end if;
  if p_member_id = v_owner then
    raise exception 'You cannot start a conversation with yourself'
      using errcode = '22023', hint = 'member_id';
  end if;

  v_key := least(v_owner::text, p_member_id::text) || ':' || greatest(v_owner::text, p_member_id::text);

  insert into public.conversations (pair_key) values (v_key)
  on conflict (pair_key) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.conversations where pair_key = v_key;
  else
    insert into public.conversation_participants (conversation_id, member_id)
    values (v_id, v_owner), (v_id, p_member_id);
  end if;
  return v_id;
end;
$$;
revoke execute on function public.start_conversation(uuid) from public, anon, authenticated;
grant execute on function public.start_conversation(uuid) to anon, authenticated;
