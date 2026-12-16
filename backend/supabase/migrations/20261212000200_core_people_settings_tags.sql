-- 0002 · People directory, follows, workspace settings (owner identity), tags.
-- Each table enables RLS, revokes Supabase's default grants, then grants exactly
-- what the UI needs, all in this migration.

revoke execute on function app.set_updated_at() from public;

-- ---------------------------------------------------------------------------
-- disciplines — lookup behind the People "Category" filter
-- ---------------------------------------------------------------------------
create table public.disciplines (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(btrim(name)) between 1 and 60),
  slug       text not null unique check (slug ~ '^[a-z0-9-]+$'),
  created_at timestamptz not null default now()
);

alter table public.disciplines enable row level security;
revoke all on public.disciplines from anon, authenticated;
grant select on public.disciplines to anon, authenticated;
create policy disciplines_select on public.disciplines
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- members — people shown across the app (not auth users)
-- ---------------------------------------------------------------------------
create table public.members (
  id            uuid primary key default gen_random_uuid(),
  member_number int  not null unique generated always as identity,
  full_name     text not null check (char_length(btrim(full_name)) between 1 and 100),
  username      extensions.citext not null unique
                  check (username::text ~ '^[a-z0-9._-]{3,32}$'),
  email         extensions.citext unique
                  check (email is null or email::text ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  job_title     text not null check (char_length(btrim(job_title)) between 1 and 80),
  discipline_id uuid references public.disciplines (id) on delete set null,
  bio           text check (bio is null or char_length(bio) <= 500),
  avatar_url    text,
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index members_discipline_idx on public.members (discipline_id);
create index members_full_name_trgm_idx on public.members
  using gin (full_name extensions.gin_trgm_ops);

create trigger members_set_updated_at before update on public.members
  for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- workspace_settings — singleton row: who "me" is, plus the Settings screens
-- ---------------------------------------------------------------------------
create table public.workspace_settings (
  id                   boolean primary key default true check (id),
  owner_member_id      uuid not null references public.members (id) on delete restrict,
  language             text not null default 'en'
                         check (language in ('en', 'ar', 'fr', 'es', 'de')),
  timezone             text not null default 'UTC',
  time_format          text not null default '24h' check (time_format in ('24h', '12h')),
  notify_message       boolean not null default true,
  notify_task_update   boolean not null default false,
  notify_task_deadline boolean not null default true,
  notify_mentor_help   boolean not null default false,
  updated_at           timestamptz not null default now()
);

create or replace function app.validate_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown timezone "%"', new.timezone
      using errcode = '22023', hint = 'timezone';
  end if;
  return new;
end;
$$;
revoke execute on function app.validate_timezone() from public;

create trigger workspace_settings_validate_tz
  before insert or update of timezone on public.workspace_settings
  for each row execute function app.validate_timezone();
create trigger workspace_settings_set_updated_at before update on public.workspace_settings
  for each row execute function app.set_updated_at();

-- "Me". STABLE + SECURITY DEFINER so policies can call it cheaply as
-- (select app.owner_id()) without the caller needing table privileges.
create or replace function app.owner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select owner_member_id from public.workspace_settings where id;
$$;
revoke execute on function app.owner_id() from public;
grant execute on function app.owner_id() to anon, authenticated, service_role;

alter table public.workspace_settings enable row level security;
revoke all on public.workspace_settings from anon, authenticated;
grant select on public.workspace_settings to anon, authenticated;
grant update (language, timezone, time_format,
              notify_message, notify_task_update, notify_task_deadline, notify_mentor_help)
  on public.workspace_settings to anon, authenticated;
create policy workspace_settings_select on public.workspace_settings
  for select to anon, authenticated using (true);
create policy workspace_settings_update on public.workspace_settings
  for update to anon, authenticated using (true) with check (true);

-- members RLS (needs app.owner_id)
alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to anon, authenticated;
grant update (full_name, job_title, bio, avatar_url, discipline_id, last_seen_at)
  on public.members to anon, authenticated;
create policy members_select on public.members
  for select to anon, authenticated using (true);
create policy members_update_owner on public.members
  for update to anon, authenticated
  using (id = (select app.owner_id()))
  with check (id = (select app.owner_id()));

-- ---------------------------------------------------------------------------
-- member_follows — Follow / Followed
-- ---------------------------------------------------------------------------
create table public.member_follows (
  follower_id uuid not null references public.members (id) on delete cascade,
  followee_id uuid not null references public.members (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index member_follows_followee_idx on public.member_follows (followee_id);

-- The client only sends followee_id; the follower is always "me".
create or replace function app.force_follower_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') or new.follower_id is null then
    new.follower_id := app.owner_id();
  end if;
  return new;
end;
$$;
revoke execute on function app.force_follower_owner() from public;
create trigger member_follows_force_owner before insert on public.member_follows
  for each row execute function app.force_follower_owner();

alter table public.member_follows enable row level security;
revoke all on public.member_follows from anon, authenticated;
grant select, delete on public.member_follows to anon, authenticated;
grant insert (followee_id) on public.member_follows to anon, authenticated;
create policy member_follows_select on public.member_follows
  for select to anon, authenticated using (true);
create policy member_follows_insert_owner on public.member_follows
  for insert to anon, authenticated
  with check (follower_id = (select app.owner_id()));
create policy member_follows_delete_owner on public.member_follows
  for delete to anon, authenticated
  using (follower_id = (select app.owner_id()));

-- ---------------------------------------------------------------------------
-- tags — task categories ("DESIGN SYSTEM", "UI UX Design", …)
-- ---------------------------------------------------------------------------
create table public.tags (
  id         uuid primary key default gen_random_uuid(),
  name       extensions.citext not null unique
               check (char_length(btrim(name::text)) between 1 and 40),
  color      text not null check (color in ('green', 'pink', 'blue', 'purple', 'orange', 'yellow')),
  created_at timestamptz not null default now()
);

alter table public.tags enable row level security;
revoke all on public.tags from anon, authenticated;
grant select on public.tags to anon, authenticated;
create policy tags_select on public.tags
  for select to anon, authenticated using (true);
