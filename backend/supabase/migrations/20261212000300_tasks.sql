-- 0003 · Tasks, assignees, tags, checklist ("Essence of Assessment").

create table public.tasks (
  id               uuid primary key default gen_random_uuid(),
  task_number      bigint not null unique generated always as identity (start with 25001),
  title            text not null check (char_length(btrim(title)) between 1 and 200),
  description      text check (description is null or char_length(description) <= 5000),
  status           text not null default 'todo'
                     check (status in ('todo', 'in_progress', 'on_hold', 'in_transit', 'completed')),
  priority         text not null default 'medium'
                     check (priority in ('low', 'medium', 'high', 'urgent')),
  estimate_minutes int check (estimate_minutes is null or estimate_minutes between 1 and 525600),
  starts_at        timestamptz,
  due_at           timestamptz,
  cover_image_url  text,
  board_position   double precision not null default 0,
  created_by       uuid references public.members (id) on delete set null,
  started_at       timestamptz,
  completed_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint tasks_start_before_due
    check (starts_at is null or due_at is null or starts_at <= due_at),
  constraint tasks_completed_at_matches_status
    check ((status = 'completed') = (completed_at is not null))
);

create index tasks_status_position_idx on public.tasks (status, board_position);
create index tasks_due_at_idx          on public.tasks (due_at);
create index tasks_completed_at_idx    on public.tasks (completed_at);
create index tasks_created_at_idx      on public.tasks (created_at desc);
create index tasks_title_trgm_idx      on public.tasks using gin (title extensions.gin_trgm_ops);

-- Owns created_by, started_at and completed_at. Clients have no grant on these
-- columns; a BEFORE trigger may still set them because column privileges
-- apply only to columns named in the statement.
create or replace function app.tasks_lifecycle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.created_by is null or current_user in ('anon', 'authenticated') then
      new.created_by := app.owner_id();
    end if;
  end if;

  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status is distinct from 'completed' then
      new.completed_at := coalesce(case when tg_op = 'INSERT' then new.completed_at end, app.now());
    end if;
  else
    new.completed_at := null;
  end if;

  if new.status <> 'todo' and new.started_at is null then
    new.started_at := coalesce(new.completed_at, app.now());
  end if;

  return new;
end;
$$;
revoke execute on function app.tasks_lifecycle() from public;

create trigger tasks_lifecycle before insert or update of status on public.tasks
  for each row execute function app.tasks_lifecycle();
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function app.set_updated_at();

alter table public.tasks enable row level security;
revoke all on public.tasks from anon, authenticated;
grant select, delete on public.tasks to anon, authenticated;
grant insert (title, description, status, priority, estimate_minutes, starts_at, due_at,
              cover_image_url, board_position)
  on public.tasks to anon, authenticated;
grant update (title, description, status, priority, estimate_minutes, starts_at, due_at,
              cover_image_url, board_position)
  on public.tasks to anon, authenticated;
create policy tasks_select on public.tasks for select to anon, authenticated using (true);
create policy tasks_insert on public.tasks for insert to anon, authenticated with check (true);
create policy tasks_update on public.tasks for update to anon, authenticated using (true) with check (true);
create policy tasks_delete on public.tasks for delete to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
create table public.task_assignees (
  task_id     uuid not null references public.tasks (id) on delete cascade,
  member_id   uuid not null references public.members (id) on delete cascade,
  is_lead     boolean not null default false,
  assigned_at timestamptz not null default now(),
  primary key (task_id, member_id)
);
create index task_assignees_member_idx on public.task_assignees (member_id);
create unique index task_assignees_one_lead_idx on public.task_assignees (task_id) where is_lead;

alter table public.task_assignees enable row level security;
revoke all on public.task_assignees from anon, authenticated;
grant select, delete on public.task_assignees to anon, authenticated;
grant insert (task_id, member_id, is_lead) on public.task_assignees to anon, authenticated;
grant update (is_lead) on public.task_assignees to anon, authenticated;
create policy task_assignees_select on public.task_assignees for select to anon, authenticated using (true);
create policy task_assignees_insert on public.task_assignees for insert to anon, authenticated with check (true);
create policy task_assignees_update on public.task_assignees for update to anon, authenticated using (true) with check (true);
create policy task_assignees_delete on public.task_assignees for delete to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
create table public.task_tags (
  task_id  uuid not null references public.tasks (id) on delete cascade,
  tag_id   uuid not null references public.tags (id) on delete restrict,
  position smallint not null default 0 check (position >= 0),
  primary key (task_id, tag_id),
  unique (task_id, position)
);
create index task_tags_tag_idx on public.task_tags (tag_id);

alter table public.task_tags enable row level security;
revoke all on public.task_tags from anon, authenticated;
grant select, delete on public.task_tags to anon, authenticated;
grant insert (task_id, tag_id, position) on public.task_tags to anon, authenticated;
grant update (position) on public.task_tags to anon, authenticated;
create policy task_tags_select on public.task_tags for select to anon, authenticated using (true);
create policy task_tags_insert on public.task_tags for insert to anon, authenticated with check (true);
create policy task_tags_update on public.task_tags for update to anon, authenticated using (true) with check (true);
create policy task_tags_delete on public.task_tags for delete to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
create table public.task_checklist_items (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  position   int  not null check (position >= 0),
  title      text not null check (char_length(btrim(title)) between 1 and 200),
  is_done    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, position)
);

create trigger task_checklist_items_set_updated_at before update on public.task_checklist_items
  for each row execute function app.set_updated_at();

alter table public.task_checklist_items enable row level security;
revoke all on public.task_checklist_items from anon, authenticated;
grant select, delete on public.task_checklist_items to anon, authenticated;
grant insert (task_id, position, title, is_done) on public.task_checklist_items to anon, authenticated;
grant update (position, title, is_done) on public.task_checklist_items to anon, authenticated;
create policy checklist_select on public.task_checklist_items for select to anon, authenticated using (true);
create policy checklist_insert on public.task_checklist_items for insert to anon, authenticated with check (true);
create policy checklist_update on public.task_checklist_items for update to anon, authenticated using (true) with check (true);
create policy checklist_delete on public.task_checklist_items for delete to anon, authenticated using (true);
