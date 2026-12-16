-- 0007 · Notifications (bell popover). Rows are produced only by the triggers
-- and functions below, never inserted by clients. Each source honours the
-- matching workspace_settings.notify_* preference where one exists.

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.members (id) on delete cascade,
  type         text not null check (type in ('settings', 'event_update', 'profile', 'application_error',
                                             'task_update', 'task_deadline', 'message', 'mentor_help')),
  title        text not null check (char_length(btrim(title)) between 1 and 120),
  body         text check (body is null or char_length(body) <= 500),
  link_path    text check (link_path is null or link_path ~ '^/'),
  dedupe_key   text,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index notifications_recipient_created_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;
create unique index notifications_dedupe_idx on public.notifications (recipient_id, type, dedupe_key)
  where dedupe_key is not null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to anon, authenticated;
grant update (read_at) on public.notifications to anon, authenticated;
create policy notifications_select_owner on public.notifications
  for select to anon, authenticated using (recipient_id = (select app.owner_id()));
create policy notifications_update_owner on public.notifications
  for update to anon, authenticated
  using (recipient_id = (select app.owner_id()))
  with check (recipient_id = (select app.owner_id()));

alter publication supabase_realtime add table public.notifications;

-- Shared writer. SECURITY DEFINER because clients have no INSERT on notifications.
create or replace function app.notify_owner(
  p_type text, p_title text, p_body text, p_link text, p_dedupe text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := app.owner_id();
begin
  if v_owner is null then
    return;
  end if;
  insert into public.notifications (recipient_id, type, title, body, link_path, dedupe_key, created_at)
  values (v_owner, p_type, p_title, p_body, p_link, p_dedupe, app.now())
  on conflict (recipient_id, type, dedupe_key) where dedupe_key is not null do nothing;
end;
$$;
revoke execute on function app.notify_owner(text, text, text, text, text) from public;

create or replace function app.pref(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_name
           when 'message'       then ws.notify_message
           when 'task_update'   then ws.notify_task_update
           when 'task_deadline' then ws.notify_task_deadline
           when 'mentor_help'   then ws.notify_mentor_help
         end
  from public.workspace_settings ws where ws.id;
$$;
revoke execute on function app.pref(text) from public;

-- task_update: the owner is assigned to a task, or a task the owner is on changes status.
create or replace function app.notify_task_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task public.tasks;
begin
  if not coalesce(app.pref('task_update'), false) then
    return null;
  end if;

  if tg_table_name = 'task_assignees' then
    if new.member_id is distinct from app.owner_id() then
      return null;
    end if;
    select * into v_task from public.tasks where id = new.task_id;
    perform app.notify_owner('task_update', 'Task assigned',
      'You were assigned to "' || v_task.title || '"', '/tasks/' || v_task.task_number);
  else
    if not exists (select 1 from public.task_assignees
                   where task_id = new.id and member_id = app.owner_id()) then
      return null;
    end if;
    perform app.notify_owner('task_update', 'Task Update',
      '"' || new.title || '" moved to ' || replace(new.status, '_', ' '), '/tasks/' || new.task_number);
  end if;
  return null;
end;
$$;
revoke execute on function app.notify_task_update() from public;

create trigger task_assignees_notify after insert on public.task_assignees
  for each row execute function app.notify_task_update();
create trigger tasks_notify_status after update of status on public.tasks
  for each row when (old.status is distinct from new.status)
  execute function app.notify_task_update();

-- message: an incoming message from someone else.
create or replace function app.notify_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender text;
begin
  if new.sender_id = app.owner_id() or not coalesce(app.pref('message'), false) then
    return null;
  end if;
  select full_name into v_sender from public.members where id = new.sender_id;
  perform app.notify_owner('message', coalesce(v_sender, 'New message'),
    coalesce(left(new.body, 120), 'Sent an image'), '/messages/' || new.conversation_id);
  return null;
end;
$$;
revoke execute on function app.notify_message() from public;
create trigger messages_notify after insert on public.messages
  for each row execute function app.notify_message();

-- event_update: the date of an event the owner attends or organises changes.
create or replace function app.notify_event_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.organizer_id = app.owner_id()
     or exists (select 1 from public.event_attendees
                where event_id = new.id and member_id = app.owner_id()) then
    perform app.notify_owner('event_update', 'Event Update',
      '"' || new.title || '" date was updated', '/calendar?event=' || new.id);
  end if;
  return null;
end;
$$;
revoke execute on function app.notify_event_update() from public;
create trigger events_notify_update after update of starts_at, ends_at on public.events
  for each row when (old.starts_at is distinct from new.starts_at or old.ends_at is distinct from new.ends_at)
  execute function app.notify_event_update();

-- settings: confirmation after settings are saved.
create or replace function app.notify_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.notify_owner('settings', 'Settings', 'Dashboard settings were updated', '/settings');
  return null;
end;
$$;
revoke execute on function app.notify_settings() from public;
create trigger workspace_settings_notify after update on public.workspace_settings
  for each row execute function app.notify_settings();

-- profile: confirmation after the owner's profile changes (ignores presence pings).
create or replace function app.notify_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.id = app.owner_id()
     and (old.full_name, old.job_title, old.bio, old.avatar_url, old.discipline_id)
         is distinct from (new.full_name, new.job_title, new.bio, new.avatar_url, new.discipline_id) then
    perform app.notify_owner('profile', 'Profile', 'Your profile was updated', '/?account=1');
  end if;
  return null;
end;
$$;
revoke execute on function app.notify_profile() from public;
create trigger members_notify_profile after update on public.members
  for each row execute function app.notify_profile();

-- task_deadline: idempotent sweep (once per task per day) for unfinished tasks
-- assigned to the owner and due within 24 hours. Called on app start and, on
-- hosted Supabase, may also be scheduled with pg_cron.
create or replace function public.refresh_deadline_notifications()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int := 0;
  r record;
begin
  if not coalesce(app.pref('task_deadline'), false) then
    return 0;
  end if;
  for r in
    select t.id, t.title, t.task_number, t.due_at
      from public.tasks t
      join public.task_assignees ta on ta.task_id = t.id and ta.member_id = app.owner_id()
     where t.status <> 'completed'
       and t.due_at between app.now() and app.now() + interval '24 hours'
  loop
    perform app.notify_owner('task_deadline', 'Task Deadline',
      '"' || r.title || '" is due soon', '/tasks/' || r.task_number,
      r.id::text || ':' || to_char(app.now(), 'YYYY-MM-DD'));
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.refresh_deadline_notifications() from public, anon, authenticated;
grant execute on function public.refresh_deadline_notifications() to anon, authenticated;
