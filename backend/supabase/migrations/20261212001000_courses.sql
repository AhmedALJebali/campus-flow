-- 0010 · Courses (Campus Flow): a course has a name, code, instructor and
-- description; a task may belong to one course.
-- Anonymous shared access follows the same explicit, minimal pattern as tasks
-- (see docs/SECURITY.md): RLS on, column-level grants, one policy per verb.

create table public.courses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  code        text not null check (char_length(btrim(code)) between 1 and 20),
  instructor  text not null check (char_length(btrim(instructor)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index courses_code_key on public.courses (lower(code));
create index courses_name_idx on public.courses (name);

create trigger courses_set_updated_at before update on public.courses
  for each row execute function app.set_updated_at();

alter table public.courses enable row level security;
revoke all on public.courses from anon, authenticated;
grant select, delete on public.courses to anon, authenticated;
grant insert (name, code, instructor, description) on public.courses to anon, authenticated;
grant update (name, code, instructor, description) on public.courses to anon, authenticated;
create policy courses_select on public.courses for select to anon, authenticated using (true);
create policy courses_insert on public.courses for insert to anon, authenticated with check (true);
create policy courses_update on public.courses for update to anon, authenticated using (true) with check (true);
create policy courses_delete on public.courses for delete to anon, authenticated using (true);

-- Deleting a course keeps its tasks; they simply lose the course.
alter table public.tasks
  add column course_id uuid references public.courses (id) on delete set null;
create index tasks_course_id_idx on public.tasks (course_id);
grant insert (course_id) on public.tasks to anon, authenticated;
grant update (course_id) on public.tasks to anon, authenticated;

-- task_overview gains the course columns (appended, so existing columns keep their order).
create or replace view public.task_overview with (security_invoker = true) as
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
  f.last_file_at,
  t.course_id,
  c.name as course_name,
  c.code as course_code
from public.tasks t
left join public.courses c on c.id = t.course_id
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

revoke all on public.task_overview from anon, authenticated;
grant select on public.task_overview to anon, authenticated;
