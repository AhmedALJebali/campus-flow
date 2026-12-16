-- 0006 · Direct messages (Message screen).
-- Each conversation has exactly two participants; one of them is the owner.
-- Clients only see conversations the owner takes part in.

create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  pair_key        text not null unique,          -- "<smaller uuid>:<larger uuid>"
  last_message_at timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index conversations_last_message_idx on public.conversations (last_message_at desc nulls last);
create trigger conversations_set_updated_at before update on public.conversations
  for each row execute function app.set_updated_at();

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  member_id       uuid not null references public.members (id) on delete cascade,
  last_read_at    timestamptz,
  primary key (conversation_id, member_id)
);
create index conversation_participants_member_idx on public.conversation_participants (member_id);

create or replace function app.limit_two_participants()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.conversation_participants
      where conversation_id = new.conversation_id) >= 2 then
    raise exception 'A conversation has at most two participants'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function app.limit_two_participants() from public;
create trigger conversation_participants_limit before insert on public.conversation_participants
  for each row execute function app.limit_two_participants();

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid references public.members (id) on delete set null,
  body            text check (body is null or char_length(btrim(body)) between 1 and 4000),
  attachment_path text check (attachment_path is null
                              or attachment_path ~ '^[0-9a-f-]{36}/[^/]{1,255}$'),
  created_at      timestamptz not null default now(),
  constraint messages_has_content check (body is not null or attachment_path is not null)
);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at desc);

-- Does the owner take part in this conversation? SECURITY DEFINER avoids RLS
-- recursion when policies on participants consult participants.
create or replace function app.owner_in_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = p_conversation_id
      and cp.member_id = (select ws.owner_member_id from public.workspace_settings ws where ws.id)
  );
$$;
revoke execute on function app.owner_in_conversation(uuid) from public;
grant execute on function app.owner_in_conversation(uuid) to anon, authenticated, service_role;

-- Client messages are always sent by "me". Every sender must be a participant.
create or replace function app.messages_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') or new.sender_id is null then
    new.sender_id := app.owner_id();
  end if;
  if not exists (select 1 from public.conversation_participants cp
                 where cp.conversation_id = new.conversation_id and cp.member_id = new.sender_id) then
    raise exception 'Sender is not a participant of this conversation'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function app.messages_before_insert() from public;
create trigger messages_before_insert before insert on public.messages
  for each row execute function app.messages_before_insert();

-- Keeps conversations.last_message_at current. Anon cannot update
-- conversations, so this runs as definer.
create or replace function app.messages_touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations
     set last_message_at = greatest(coalesce(last_message_at, new.created_at), new.created_at)
   where id = new.conversation_id;
  return null;
end;
$$;
revoke execute on function app.messages_touch_conversation() from public;
create trigger messages_touch_conversation after insert on public.messages
  for each row execute function app.messages_touch_conversation();

-- RLS ------------------------------------------------------------------------
alter table public.conversations enable row level security;
revoke all on public.conversations from anon, authenticated;
grant select on public.conversations to anon, authenticated;
create policy conversations_select_owner on public.conversations
  for select to anon, authenticated using (app.owner_in_conversation(id));

alter table public.conversation_participants enable row level security;
revoke all on public.conversation_participants from anon, authenticated;
grant select on public.conversation_participants to anon, authenticated;
create policy conversation_participants_select_owner on public.conversation_participants
  for select to anon, authenticated using (app.owner_in_conversation(conversation_id));

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to anon, authenticated;
grant insert (conversation_id, body, attachment_path) on public.messages to anon, authenticated;
create policy messages_select_owner on public.messages
  for select to anon, authenticated using (app.owner_in_conversation(conversation_id));
create policy messages_insert_owner on public.messages
  for insert to anon, authenticated
  with check (sender_id = (select app.owner_id()) and app.owner_in_conversation(conversation_id));

-- Marks a conversation read for "me" at the server's clock.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := app.now();
begin
  update public.conversation_participants
     set last_read_at = v_now
   where conversation_id = p_conversation_id
     and member_id = app.owner_id();
  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;
  return v_now;
end;
$$;
revoke execute on function public.mark_conversation_read(uuid) from public, anon, authenticated;
grant execute on function public.mark_conversation_read(uuid) to anon, authenticated;

-- Realtime: new messages are pushed to subscribed clients (RLS applies).
alter publication supabase_realtime add table public.messages;
