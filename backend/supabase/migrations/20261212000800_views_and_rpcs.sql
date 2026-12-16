-- 0008 · Read models (views) and multi-step operations (RPCs).
-- Views are security_invoker, so the caller's RLS applies. RPCs are SECURITY
-- INVOKER unless stated otherwise.

-- ---------------------------------------------------------------------------
-- task_overview — tasks with derived progress, overdue state, board column,
-- assignees and tags. Used by Dashboard, My Tasks, Kanban and Task Details.
-- ---------------------------------------------------------------------------
create view public.task_overview with (security_invoker = true) as
select
  t.id, t.task_number, t.title, t.description, t.status, t.priority, t.estimate_minutes,
  t.starts_at, t.due_at, t.cover_image_url, t.board_position, t.created_by,
  t.started_at, t.completed_at, t.created_at, t.updated_at,
  coalesce(cl.total, 0)::int as checklist_total,
  coalesce(cl.done, 0)::int  as checklist_done,
  case
    when coalesce(cl.total, 0) = 0 then case when t.status = 'completed' then 100 else 0 end
    else round(100.0 * cl.done / cl.total)::int
  end as progress_pct,
  (t.due_at is not null and t.due_at < app.now() and t.status <> 'completed') as is_overdue,
  case when t.due_at is not null and t.due_at < app.now() and t.status <> 'completed'
       then 'overdue' else t.status end as display_status,
  case t.status when 'todo' then 'todo' when 'completed' then 'done' else 'in_progress' end as board_column,
  coalesce(a.assignee_ids, '{}') as assignee_ids,
  coalesce(a.assignees, '[]'::jsonb) as assignees,
  coalesce(g.tag_ids, '{}') as tag_ids,
  coalesce(g.tags, '[]'::jsonb) as tags,
  f.last_file_at
from public.tasks t
left join lateral (
  select count(*) as total, count(*) filter (where i.is_done) as done
  from public.task_checklist_items i where i.task_id = t.id
) cl on true
left join lateral (
  select array_agg(m.id order by ta.is_lead desc, ta.assigned_at, m.full_name) as assignee_ids,
         jsonb_agg(jsonb_build_object(
           'id', m.id, 'full_name', m.full_name, 'avatar_url', m.avatar_url,
           'job_title', m.job_title, 'member_number', m.member_number, 'is_lead', ta.is_lead)
           order by ta.is_lead desc, ta.assigned_at, m.full_name) as assignees
  from public.task_assignees ta join public.members m on m.id = ta.member_id
  where ta.task_id = t.id
) a on true
left join lateral (
  select array_agg(tg.id order by tt.position) as tag_ids,
         jsonb_agg(jsonb_build_object('id', tg.id, 'name', tg.name, 'color', tg.color)
                   order by tt.position) as tags
  from public.task_tags tt join public.tags tg on tg.id = tt.tag_id
  where tt.task_id = t.id
) g on true
left join lateral (
  select max(fl.created_at) as last_file_at from public.files fl where fl.task_id = t.id
) f on true;

revoke all on public.task_overview from anon, authenticated;
grant select on public.task_overview to anon, authenticated;

-- ---------------------------------------------------------------------------
-- member_overview — People screen: counts, follow state, recency.
-- ---------------------------------------------------------------------------
create view public.member_overview with (security_invoker = true) as
select
  m.id, m.member_number, m.full_name, m.username, m.email, m.job_title, m.discipline_id,
  d.name as discipline_name, d.slug as discipline_slug,
  m.bio, m.avatar_url, m.last_seen_at, m.created_at, m.updated_at,
  (m.id = app.owner_id()) as is_owner,
  (select count(*) from public.task_assignees ta where ta.member_id = m.id)::int as task_count,
  (select count(*) from public.member_follows f where f.followee_id = m.id)::int as follower_count,
  exists (select 1 from public.member_follows f
          where f.followee_id = m.id and f.follower_id = app.owner_id()) as is_followed,
  greatest(
    (select f.created_at from public.member_follows f
      where f.followee_id = m.id and f.follower_id = app.owner_id()),
    (select max(ta.assigned_at) from public.task_assignees ta where ta.member_id = m.id),
    (select max(c.last_message_at)
       from public.conversation_participants cp
       join public.conversations c on c.id = cp.conversation_id
      where cp.member_id = m.id and app.owner_in_conversation(cp.conversation_id))
  ) as last_interaction_at
from public.members m
left join public.disciplines d on d.id = m.discipline_id;

revoke all on public.member_overview from anon, authenticated;
grant select on public.member_overview to anon, authenticated;

-- ---------------------------------------------------------------------------
-- conversation_overview — Message list rows for "me".
-- ---------------------------------------------------------------------------
create view public.conversation_overview with (security_invoker = true) as
select
  c.id, c.last_message_at, c.created_at,
  other.member_id     as counterpart_id,
  m.full_name         as counterpart_name,
  m.avatar_url        as counterpart_avatar_url,
  m.last_seen_at      as counterpart_last_seen_at,
  lm.id               as last_message_id,
  lm.body             as last_message_body,
  (lm.attachment_path is not null) as last_message_has_attachment,
  (lm.sender_id = me.member_id)    as last_message_from_me,
  lm.created_at       as last_message_created_at,
  me.last_read_at,
  (select count(*) from public.messages x
    where x.conversation_id = c.id
      and x.sender_id is distinct from me.member_id
      and (me.last_read_at is null or x.created_at > me.last_read_at))::int as unread_count,
  (lm.sender_id = me.member_id and other.last_read_at is not null
     and other.last_read_at >= lm.created_at) as last_message_read
from public.conversations c
join public.conversation_participants me
  on me.conversation_id = c.id and me.member_id = app.owner_id()
join public.conversation_participants other
  on other.conversation_id = c.id and other.member_id <> me.member_id
join public.members m on m.id = other.member_id
left join lateral (
  select x.* from public.messages x where x.conversation_id = c.id
  order by x.created_at desc limit 1
) lm on true;

revoke all on public.conversation_overview from anon, authenticated;
grant select on public.conversation_overview to anon, authenticated;

-- ---------------------------------------------------------------------------
-- dashboard_stats — Running Task card + Activity chart. Days are bucketed in
-- the workspace timezone.
-- ---------------------------------------------------------------------------
create or replace function public.dashboard_stats(p_from date, p_to date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_tz text;
  v_total int; v_running int; v_completed int; v_todo int; v_overdue int;
  v_daily jsonb;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Invalid date range' using errcode = '22023', hint = 'range';
  end if;

  select timezone into v_tz from public.workspace_settings where id;
  v_tz := coalesce(v_tz, 'UTC');

  select count(*),
         count(*) filter (where status in ('in_progress', 'on_hold', 'in_transit')),
         count(*) filter (where status = 'completed'),
         count(*) filter (where status = 'todo'),
         count(*) filter (where status <> 'completed' and due_at < app.now())
    into v_total, v_running, v_completed, v_todo, v_overdue
    from public.tasks;

  select jsonb_agg(jsonb_build_object('day', d.day, 'completed', coalesce(c.n, 0)) order by d.day)
    into v_daily
    from (select gs::date as day from generate_series(p_from, p_to, interval '1 day') gs) d
    left join (
      select (t.completed_at at time zone v_tz)::date as day, count(*) as n
        from public.tasks t
       where t.completed_at is not null
         and (t.completed_at at time zone v_tz)::date between p_from and p_to
       group by 1
    ) c on c.day = d.day;

  return jsonb_build_object(
    'total', v_total,
    'running', v_running,
    'completed', v_completed,
    'todo', v_todo,
    'overdue', v_overdue,
    'completion_pct', case when v_total = 0 then 0 else round(100.0 * v_completed / v_total)::int end,
    'daily', coalesce(v_daily, '[]'::jsonb),
    'timezone', v_tz
  );
end;
$$;
revoke execute on function public.dashboard_stats(date, date) from public, anon, authenticated;
grant execute on function public.dashboard_stats(date, date) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- create_task — the Create Task modal and kanban "+". One transaction.
-- p_assignee accepts an email or a username (the form label says both).
-- ---------------------------------------------------------------------------
create or replace function public.create_task(
  p_title            text,
  p_assignee         text        default null,
  p_starts_at        timestamptz default null,
  p_due_at           timestamptz default null,
  p_description      text        default null,
  p_status           text        default 'todo',
  p_priority         text        default 'medium',
  p_estimate_minutes int         default null,
  p_tag_ids          uuid[]      default '{}',
  p_checklist        text[]      default '{}',
  p_cover_image_url  text        default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_task_id  uuid;
  v_member   uuid;
  v_position double precision;
  v_lookup   text := lower(btrim(coalesce(p_assignee, '')));
begin
  if p_title is null or char_length(btrim(p_title)) = 0 then
    raise exception 'Task title is required' using errcode = '22023', hint = 'title';
  end if;
  if p_due_at is not null and p_due_at < app.now() - interval '1 minute' then
    raise exception 'Due date cannot be in the past' using errcode = '22023', hint = 'due_at';
  end if;

  if v_lookup <> '' then
    v_lookup := ltrim(v_lookup, '@');
    select m.id into v_member
      from public.members m
     where lower(m.email::text) = v_lookup or lower(m.username::text) = v_lookup
     limit 1;
    if v_member is null then
      raise exception 'No member matches "%"', p_assignee using errcode = 'P0002', hint = 'assignee';
    end if;
  end if;

  select coalesce(max(board_position), 0) + 1 into v_position
    from public.tasks where status = coalesce(p_status, 'todo');

  insert into public.tasks (title, description, status, priority, estimate_minutes,
                            starts_at, due_at, cover_image_url, board_position)
  values (btrim(p_title), nullif(btrim(p_description), ''), coalesce(p_status, 'todo'),
          coalesce(p_priority, 'medium'), p_estimate_minutes, p_starts_at, p_due_at,
          p_cover_image_url, v_position)
  returning id into v_task_id;

  if v_member is not null then
    insert into public.task_assignees (task_id, member_id, is_lead) values (v_task_id, v_member, true);
  end if;

  insert into public.task_tags (task_id, tag_id, position)
  select v_task_id, tag_id, (ord - 1)::smallint
    from unnest(coalesce(p_tag_ids, '{}')) with ordinality as x(tag_id, ord);

  insert into public.task_checklist_items (task_id, position, title)
  select v_task_id, (ord - 1)::int, btrim(item)
    from unnest(coalesce(p_checklist, '{}')) with ordinality as x(item, ord)
   where btrim(item) <> '';

  return v_task_id;
end;
$$;
revoke execute on function public.create_task(text, text, timestamptz, timestamptz, text, text, text, int, uuid[], text[], text)
  from public, anon, authenticated;
grant execute on function public.create_task(text, text, timestamptz, timestamptz, text, text, text, int, uuid[], text[], text)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- move_task — kanban drag & drop. Moving inside "In progress" keeps on_hold /
-- in_transit rather than resetting them.
-- ---------------------------------------------------------------------------
create or replace function public.move_task(p_task_id uuid, p_column text, p_position double precision)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_current text;
  v_status  text;
begin
  select status into v_current from public.tasks where id = p_task_id;
  if not found then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;

  v_status := case p_column
    when 'todo' then 'todo'
    when 'done' then 'completed'
    when 'in_progress' then
      case when v_current in ('in_progress', 'on_hold', 'in_transit') then v_current else 'in_progress' end
  end;
  if v_status is null then
    raise exception 'Unknown board column "%"', p_column using errcode = '22023', hint = 'column';
  end if;

  update public.tasks
     set status = v_status, board_position = coalesce(p_position, board_position)
   where id = p_task_id;
end;
$$;
revoke execute on function public.move_task(uuid, text, double precision) from public, anon, authenticated;
grant execute on function public.move_task(uuid, text, double precision) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- reorder_checklist — p_ids must list every item of the task exactly once.
-- ---------------------------------------------------------------------------
create or replace function public.reorder_checklist(p_task_id uuid, p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select array_agg(id order by id) from public.task_checklist_items where task_id = p_task_id)
     is distinct from (select array_agg(x order by x) from unnest(p_ids) x) then
    raise exception 'Item list does not match the task checklist' using errcode = '22023', hint = 'ids';
  end if;

  -- Two passes so the (task_id, position) unique constraint never collides.
  update public.task_checklist_items set position = position + 1000000 where task_id = p_task_id;
  update public.task_checklist_items i
     set position = x.ord - 1
    from unnest(p_ids) with ordinality as x(id, ord)
   where i.id = x.id and i.task_id = p_task_id;
end;
$$;
revoke execute on function public.reorder_checklist(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.reorder_checklist(uuid, uuid[]) to anon, authenticated;
