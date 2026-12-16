-- 0004 · File library ("All Files"), task file submissions, Storage buckets.

-- Buckets: private, size- and type-limited. Objects are reached through signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('task-files', 'task-files', false, 10485760, array[
     'application/pdf',
     'application/msword',
     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
     'application/vnd.ms-powerpoint',
     'application/vnd.openxmlformats-officedocument.presentationml.presentation',
     'application/vnd.ms-excel',
     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
     'text/csv', 'text/html', 'image/png', 'image/jpeg']),
  ('message-attachments', 'message-attachments', false, 5242880,
     array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anonymous clients may read and upload objects in these two buckets only.
-- Object names must be "<uuid>/<file name>". No update and no delete (least privilege).
create policy zidio_objects_select on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('task-files', 'message-attachments'));

create policy zidio_objects_insert on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id in ('task-files', 'message-attachments')
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]{1,255}$'
  );

-- ---------------------------------------------------------------------------
create table public.files (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid references public.tasks (id) on delete set null,
  name        text not null check (char_length(btrim(name)) between 1 and 255),
  extension   text generated always as (lower(substring(name from '\.([A-Za-z0-9]+)$'))) stored,
  kind        text generated always as (
                case lower(substring(name from '\.([A-Za-z0-9]+)$'))
                  when 'doc'  then 'docs'  when 'docx' then 'docs'
                  when 'pdf'  then 'pdf'
                  when 'ppt'  then 'ppt'   when 'pptx' then 'ppt'
                  when 'csv'  then 'sheet' when 'xls'  then 'sheet' when 'xlsx' then 'sheet'
                  when 'html' then 'html'
                  when 'png'  then 'image' when 'jpg'  then 'image' when 'jpeg' then 'image'
                end) stored,
  mime_type   text not null check (char_length(mime_type) between 3 and 255),
  size_bytes  bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  bucket_id   text not null default 'task-files' check (bucket_id = 'task-files'),
  object_name text not null check (object_name ~ '^[0-9a-f-]{36}/[^/]{1,255}$'),
  uploaded_by uuid references public.members (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (bucket_id, object_name),
  constraint files_supported_extension check (kind is not null)
);

create index files_created_at_idx on public.files (created_at desc);
create index files_task_idx       on public.files (task_id);
create index files_kind_idx       on public.files (kind);

-- Object lookup needs privileges anon lacks on storage internals, so it is a
-- narrow SECURITY DEFINER helper. The trigger itself stays SECURITY INVOKER so
-- that current_user still reflects the calling role.
create or replace function app.storage_object_exists(p_bucket text, p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = p_name);
$$;
revoke execute on function app.storage_object_exists(text, text) from public;
grant execute on function app.storage_object_exists(text, text) to anon, authenticated;

-- The uploader is always "me". For client inserts, the row must point at an
-- uploaded object. Privileged seeding may reference objects that don't exist locally.
create or replace function app.files_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.uploaded_by := app.owner_id();
    if not app.storage_object_exists(new.bucket_id, new.object_name) then
      raise exception 'Uploaded object % not found in bucket %', new.object_name, new.bucket_id
        using errcode = '23503', hint = 'object_name';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function app.files_before_insert() from public;
create trigger files_before_insert before insert on public.files
  for each row execute function app.files_before_insert();

alter table public.files enable row level security;
revoke all on public.files from anon, authenticated;
grant select on public.files to anon, authenticated;
grant insert (task_id, name, mime_type, size_bytes, bucket_id, object_name)
  on public.files to anon, authenticated;
create policy files_select on public.files for select to anon, authenticated using (true);
create policy files_insert on public.files for insert to anon, authenticated
  with check (uploaded_by = (select app.owner_id()));
