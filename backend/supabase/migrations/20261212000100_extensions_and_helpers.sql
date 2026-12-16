-- 0001 · Extensions, private `app` schema, shared helpers.

create extension if not exists citext  with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Private helper schema. Clients may call the helpers RLS needs, but cannot
-- read or write any table in it.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to anon, authenticated, service_role;

-- Keeps updated_at current. SECURITY INVOKER: it only edits NEW.
create or replace function app.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Optional frozen clock, for deterministic visual QA only. Production never
-- writes this table; with no row, app.now() is plain now().
create table app.clock_override (
  id        boolean primary key default true check (id),
  frozen_at timestamptz not null
);
revoke all on app.clock_override from public, anon, authenticated;

create or replace function app.now()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select frozen_at from app.clock_override where id), now());
$$;

revoke execute on function app.now() from public;
grant execute on function app.now() to anon, authenticated, service_role;
